import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { DownIcon, SearchIcon } from "@/components/icons";
import { CommentRow, PostRow } from "@/components/results";
import { Timeline } from "@/components/timeline";
import { countOverTime, coverage, hasArchive, search, type Comment, type Post } from "@/lib/archive";
import { fmtNum, href, nextMonth } from "@/lib/format";
import { searchLive } from "@/lib/pullpush";
import { BadRequest, parseFilters, type Filters, type Kind } from "@/lib/query";

export const metadata: Metadata = { title: "search", robots: { index: false } };
const KEYS = ["q", "subreddit", "author", "after", "before", "sort", "over_18"] as const;

function run(kind: Kind, p: Record<string, string | undefined>) {
  try {
    const f = parseFilters(kind, (k) => p[k]);
    // The chart shows the whole archive span, so the date range does not limit it.
    const counts = countOverTime({ ...f, after: undefined, before: undefined }, "month");
    const inRange = f.after || f.before ? countOverTime(f, "year").reduce((s, c) => s + c.count, 0) : counts.reduce((s, c) => s + c.count, 0);
    return { ...search(f), words: f.words, counts: new Map(counts.map((c) => [c.date, c.count])), total: inRange };
  } catch (e) {
    if (e instanceof BadRequest) return { error: e.message };
    throw e;
  }
}

function checkLive(kind: Kind, p: Record<string, string | undefined>): { filters: Filters } | { error: string } {
  try {
    const filters = parseFilters(kind, (k) => p[k]);
    if (!p.q && !filters.author && !filters.subreddit) return { error: "add a word, a user or a subreddit to search live." };
    return { filters };
  } catch (e) {
    if (e instanceof BadRequest) return { error: e.message };
    throw e;
  }
}

async function LiveResults({ filters: f, text, first, next }: { filters: Filters; text?: string; first?: string; next: Record<string, string | undefined> }) {
  const r = await searchLive(f, text);
  if ("error" in r) return <p className="empty" role="alert">{r.error}</p>;
  const { rows } = r;
  return (
    <>
      <div className="bar-head"><h2>{fmtNum(rows.length)} {rows.length === 1 ? f.kind.slice(0, -1) : f.kind}{r.next || f.cursor ? " on this page" : ""}</h2></div>
      {rows.map((x) => f.kind === "posts" ? <PostRow key={x.id} post={x as Post} words={f.words} live /> : <CommentRow key={x.id} comment={x as Comment} words={f.words} live />)}
      {!rows.length && <p className="empty">pullpush has no matching {f.kind}. it can miss items.</p>}
      <div className="pager">
        {first && <Link href={first} prefetch={false}>first page</Link>}
        {r.next && <Link href={href("/search", { ...next, cursor: r.next })} prefetch={false}>next page</Link>}
      </div>
    </>
  );
}

export default async function Search({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const raw = await searchParams;
  const p = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, (Array.isArray(v) ? v[0] : v) || undefined]));
  const kind: Kind = p.kind === "comments" ? "comments" : "posts";
  const keep = Object.fromEntries(KEYS.map((k) => [k, p[k]])) as Record<string, string | undefined>;
  const archive = hasArchive();
  const live = !archive || p.source === "live";
  const checked = live ? checkLive(kind, p) : null;
  const r = live ? null : run(kind, p);
  const base = { source: live ? "live" : undefined, kind: kind === "comments" ? kind : undefined, ...keep };
  const link = (over: Record<string, string | undefined>) => href("/search", { ...base, ...over });
  const file = (format: string) => href("/api/export", { kind, ...keep, format });
  return (
    <div className="wrap page">
      <form className="search" action="/search" key={JSON.stringify([live, kind, keep])}>
        {live && <input type="hidden" name="source" value="live" />}
        {kind === "comments" && <input type="hidden" name="kind" value="comments" />}
        <div className="find">
          <input name="q" defaultValue={p.q} placeholder="words, or &quot;an exact phrase&quot;" aria-label="Search words" autoComplete="off" />
          <button><SearchIcon />search</button>
        </div>
        <div className="filters">
          <label>subreddit<input name="subreddit" defaultValue={p.subreddit} placeholder="any" autoComplete="off" /></label>
          <label>user<input name="author" defaultValue={p.author} placeholder="any" autoComplete="off" /></label>
          <label>from<input name="after" type="date" defaultValue={p.after} /></label>
          <label>before<input name="before" type="date" defaultValue={p.before} /></label>
          <label>order<select name="sort" defaultValue={p.sort ?? "desc"}><option value="desc">newest first</option><option value="asc">oldest first</option></select></label>
          {kind === "posts" && <label>nsfw<select name="over_18" defaultValue={p.over_18 ?? ""}><option value="">include</option><option value="false">hide</option><option value="true">only</option></select></label>}
        </div>
      </form>
      <div className="source">
        {archive && <>
          <Link href={link({ source: undefined })} prefetch={false} aria-current={live ? undefined : "true"}>this archive</Link>
          <Link href={link({ source: "live" })} prefetch={false} aria-current={live ? "true" : undefined}>live from pullpush</Link>
        </>}
        {live && <span>{archive ? "newer data, slow." : "a search can take up to a minute."} your search is sent to pullpush.io.</span>}
      </div>
      <div className="tabs">
        <Link prefetch={false} href={link({ kind: undefined })} aria-current={kind === "posts" ? "true" : undefined}>posts</Link>
        <Link prefetch={false} href={link({ kind: "comments" })} aria-current={kind === "comments" ? "true" : undefined}>comments</Link>
        {r && !("error" in r) && r.total > 0 && <span className="get"><DownIcon /><a href={file("csv")}>csv</a><a href={file("jsonl")}>jsonl</a></span>}
      </div>
      {checked && ("error" in checked ? <p className="empty" role="alert">{checked.error}</p> : (
        <Suspense key={JSON.stringify([kind, keep, p.cursor])} fallback={<p className="empty wait" role="status">asking pullpush. this can take up to a minute.</p>}>
          <LiveResults filters={checked.filters} text={p.q} first={p.cursor ? link({}) : undefined} next={base} />
        </Suspense>
      ))}
      {r && ("error" in r ? <p className="empty" role="alert">{r.error}</p> : (
        <>
          <Timeline noun={kind} from={p.after} until={p.before}
            bars={coverage().months.map(({ month }) => ({ month, value: r.counts.get(month) ?? 0, to: link({ after: `${month}-01`, before: nextMonth(month) }) }))} />
          <div className="bar-head"><h2>{fmtNum(r.total)} {r.total === 1 ? kind.slice(0, -1) : kind}</h2>
            {(p.after || p.before) && <Link href={link({ after: undefined, before: undefined })}>clear dates</Link>}</div>
          {r.rows.map((x) => kind === "posts" ? <PostRow key={x.id} post={x as Post} words={r.words} /> : <CommentRow key={x.id} comment={x as Comment} words={r.words} />)}
          {!r.rows.length && <p className="empty">nothing matches. try fewer words or a wider date range, or <Link className="blue" prefetch={false} href={link({ source: "live" })}>search live</Link>.</p>}
          <div className="pager">
            {p.cursor && <Link href={link({})}>first page</Link>}
            {r.next && <Link href={link({ cursor: r.next })}>next page</Link>}
          </div>
        </>
      ))}
    </div>
  );
}
