import "server-only";
import type { Comment, Post } from "./archive";
import type { Filters } from "./query";
import { unescape } from "./parse.mjs";

const BASE = "https://api.pullpush.io/reddit/search";
const SIZE = 100;
const TIMEOUT_MS = 60_000;
const TTL_MS = 10 * 60_000;

export type Live = { rows: (Post | Comment)[]; next: string | null } | { error: string };
type Raw = Record<string, unknown>;

const str = (v: unknown) => (typeof v === "string" ? v : "");
const num = (v: unknown) => (Number.isFinite(Number(v)) ? Math.trunc(Number(v)) : 0);

function toRow(kind: Filters["kind"], r: Raw): Post | Comment {
  const base = {
    id: str(r.id), author: str(r.author) || "[deleted]", subreddit: str(r.subreddit),
    created_utc: num(r.created_utc), score: num(r.score),
  };
  return kind === "posts"
    ? { ...base, title: unescape(r.title), selftext: unescape(r.selftext), url: unescape(r.url),
        num_comments: num(r.num_comments), over_18: !!r.over_18, link_flair_text: str(r.link_flair_text) || null }
    : { ...base, body: unescape(r.body), link_id: str(r.link_id), parent_id: str(r.parent_id) };
}

function address(f: Filters, text?: string) {
  const q = new URLSearchParams({ size: String(SIZE), sort: f.sort, sort_type: "created_utc" });
  if (text) q.set("q", text);
  if (f.subreddit) q.set("subreddit", f.subreddit);
  if (f.author) q.set("author", f.author);
  if (f.over18 !== undefined) q.set("over_18", String(f.over18));
  // Ask for one second more on each side, then filter below. This keeps rows that share a second.
  let { after, before } = f;
  if (f.cursor && f.sort === "desc") before = Math.min(before ?? Infinity, f.cursor[0] + 1);
  if (f.cursor && f.sort === "asc") after = Math.max(after ?? 0, f.cursor[0]);
  if (after !== undefined) q.set("after", String(after - 1));
  if (before !== undefined) q.set("before", String(before));
  return `${BASE}/${f.kind === "posts" ? "submission" : "comment"}/?${q}`;
}

async function load(f: Filters, url: string): Promise<Live> {
  let res: Response;
  try {
    res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS), cache: "no-store" });
  } catch (e) {
    return { error: (e as Error).name === "TimeoutError" ? "pullpush took longer than a minute. try again, or add a subreddit or user." : "could not reach pullpush." };
  }
  if (res.status === 429) return { error: "pullpush is rate limiting this app. wait a minute, then try again." };
  if (!res.ok) return { error: `pullpush answered with an error (${res.status}). try again later.` };
  let raw: Raw[];
  try {
    const body = await res.json();
    if (!Array.isArray(body?.data)) return { error: "pullpush sent an answer this app cannot read." };
    raw = body.data;
  } catch { return { error: "pullpush sent an answer this app cannot read." }; }

  const dir = f.sort === "asc" ? 1 : -1;
  const key = (r: Post | Comment) => [r.created_utc, parseInt(r.id, 36)] as const;
  const cmp = (a: readonly [number, number], b: readonly [number, number]) => a[0] - b[0] || a[1] - b[1];
  const rows = raw.map((r) => toRow(f.kind, r))
    .filter((r) => r.id && (f.after === undefined || r.created_utc >= f.after) && (f.before === undefined || r.created_utc < f.before))
    .sort((a, b) => dir * cmp(key(a), key(b)))
    .filter((r) => !f.cursor || dir * cmp(key(r), f.cursor) > 0);
  const last = rows.at(-1);
  return { rows, next: raw.length >= SIZE && last ? key(last).join("_") : null };
}

const shared = globalThis as unknown as { liveCache?: Map<string, { at: number; value: Promise<Live> }> };
const cache = (shared.liveCache ??= new Map());

/** Search PullPush. Answers are kept for ten minutes, and equal requests share one call. Errors are not kept. */
export function searchLive(f: Filters, text?: string): Promise<Live> {
  const url = address(f, text);
  // The cursor id is not part of the address, so it must be part of the key.
  const key = `${url}|${f.cursor ?? ""}|${f.after ?? ""}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value;
  const value = load(f, url);
  cache.set(key, { at: Date.now(), value });
  value.then((v) => { if ("error" in v) cache.delete(key); });
  if (cache.size > 200) cache.delete(cache.keys().next().value!);
  return value;
}
