/** Turn request parameters into safe, typed search filters. */
export class BadRequest extends Error {}

export type Kind = "posts" | "comments";
export type Filters = {
  kind: Kind; match?: string; words: string[]; subreddit?: string; author?: string;
  after?: number; before?: number; over18?: boolean; postId?: number; parentId?: number | null;
  sort: "asc" | "desc"; limit: number; cursor?: [number, number];
};
type Get = (key: string) => string | undefined;

const UNITS: Record<string, number> = {
  s: 1, sec: 1, second: 1, min: 60, minute: 60, h: 3600, hour: 3600, d: 86400, day: 86400,
  w: 604800, week: 604800, m: 2592000, month: 2592000, y: 31536000, year: 31536000,
};

export function parseDate(v?: string): number | undefined {
  if (!v) return undefined;
  if (/^\d{9,}$/.test(v)) return v.length > 11 ? Math.floor(Number(v) / 1000) : Number(v);
  const rel = v.match(/^(\d+)\s*([a-z]+?)s?$/i);
  const unit = rel && UNITS[rel[2].toLowerCase()];
  if (rel && unit) return Math.floor(Date.now() / 1000) - Number(rel[1]) * unit;
  if (/^\d{4}(-\d{2}(-\d{2}([T ].+)?)?)?$/.test(v)) {
    // Dates with no time zone are UTC, the same as Reddit's own timestamps.
    const zoned = /[T ]/.test(v) && !/(Z|[+-]\d{2}:?\d{2})$/i.test(v) ? v.replace(" ", "T") + "Z" : v;
    const t = Date.parse(zoned);
    if (!Number.isNaN(t)) return Math.floor(t / 1000);
  }
  throw new BadRequest(`"${v}" is not a date. Use 2007-03-15, an epoch time, or an offset such as 30d.`);
}

export function parseId(v?: string): number | undefined {
  if (!v) return undefined;
  const s = v.trim().toLowerCase().replace(/^t[13]_/, "");
  if (!/^[0-9a-z]{1,10}$/.test(s)) throw new BadRequest(`"${v}" is not a valid id.`);
  return parseInt(s, 36);
}

/** Supports: word, "a phrase", -word, and OR. Every term is quoted, so user text is never FTS syntax. */
export function parseText(q: string): { match: string; words: string[] } | null {
  const yes: string[] = [], no: string[] = [], words: string[] = [];
  let or = false;
  for (const [, minus, phrase, word] of q.matchAll(/(-?)(?:"([^"]+)"|([^\s"]+))/g)) {
    if (!minus && word === "OR") { or = yes.length > 0; continue; }
    const term = (phrase ?? word).trim();
    if (!/[\p{L}\p{N}]/u.test(term)) continue;
    const quoted = `"${term.replaceAll('"', '""')}"`;
    if (minus) { no.push(quoted); continue; }
    words.push(term);
    if (or) yes[yes.length - 1] = `(${yes[yes.length - 1]} OR ${quoted})`;
    else yes.push(quoted);
    or = false;
  }
  if (!yes.length) {
    if (no.length) throw new BadRequest("Add at least one word to include, not only words to leave out.");
    return null;
  }
  const inc = yes.join(" AND ");
  return { match: no.length ? `(${inc}) NOT (${no.join(" OR ")})` : inc, words };
}

const bool = (v?: string) => (v === undefined || v === "" ? undefined : /^(true|1|yes|y)$/i.test(v));
const name = (v?: string) => v?.trim().replace(/^\/?[ru]\//i, "") || undefined;

export function parseFilters(kind: Kind, get: Get, maxLimit = 100): Filters {
  const parts: string[] = [];
  let words: string[] = [];
  const add = (v: string | undefined, col?: string) => {
    const t = v && parseText(v);
    if (!t) return;
    parts.push(col ? `{${col}} : (${t.match})` : `(${t.match})`);
    words = words.concat(t.words);
  };
  if (kind === "posts") {
    add(get("query") ?? get("q"));
    add(get("title"), "title");
    add(get("selftext"), "selftext");
  } else add(get("body") ?? get("query") ?? get("q"));

  const limit = get("limit") ? Number(get("limit")) : 25;
  if (!Number.isInteger(limit) || limit < 1 || limit > maxLimit) throw new BadRequest(`limit must be from 1 to ${maxLimit}.`);
  const sort = get("sort") || "desc";
  if (sort !== "asc" && sort !== "desc") throw new BadRequest("sort must be asc or desc.");
  const cursor = get("cursor");
  if (cursor && !/^\d+_\d+$/.test(cursor)) throw new BadRequest("cursor is not valid.");
  const parent = get("parent_id");
  return {
    kind, words, match: parts.length ? parts.join(" AND ") : undefined,
    subreddit: name(get("subreddit")), author: name(get("author")),
    after: parseDate(get("after")), before: parseDate(get("before")),
    over18: kind === "posts" ? bool(get("over_18")) : undefined,
    postId: kind === "comments" ? parseId(get("link_id")) : undefined,
    parentId: kind === "comments" && parent !== undefined ? (parent === "" ? null : parseId(parent)) : undefined,
    sort, limit, cursor: cursor ? (cursor.split("_").map(Number) as [number, number]) : undefined,
  };
}
