import type { Metadata } from "next";
import Link from "next/link";
import { DownIcon, SearchIcon } from "@/components/icons";
import { CommentRow, PostRow } from "@/components/results";
import { Timeline } from "@/components/timeline";
import { countOverTime, coverage, search, type Comment, type Post } from "@/lib/archive";
import { fmtNum, href, nextMonth } from "@/lib/format";
import { BadRequest, parseFilters, type Kind } from "@/lib/query";

export const metadata: Metadata = { title: "search" };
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

export default async function Search({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const raw = await searchParams;
  const p = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, (Array.isArray(v) ? v[0] : v) || undefined]));
  const kind: Kind = p.kind === "comments" ? "comments" : "posts";
  const keep = Object.fromEntries(KEYS.map((k) => [k, p[k]])) as Record<string, string | undefined>;
  const r = run(kind, p);
  const link = (over: Record<string, string | undefined>) => href("/search", { kind: kind === "comments" ? kind : undefined, ...keep, ...over });
  const file = (format: string) => href("/api/export", { kind, ...keep, format });
  return (
    <div className="wrap page">
      <form className="search" action="/search" key={JSON.stringify([kind, keep])}>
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
      <div className="tabs">
        <Link href={link({ kind: undefined })} aria-current={kind === "posts" ? "true" : undefined}>posts</Link>
        <Link href={link({ kind: "comments" })} aria-current={kind === "comments" ? "true" : undefined}>comments</Link>
        {!("error" in r) && r.total > 0 && <span className="get"><DownIcon /><a href={file("csv")}>csv</a><a href={file("jsonl")}>jsonl</a></span>}
      </div>
      {"error" in r ? <p className="empty" role="alert">{r.error}</p> : (
        <>
          <Timeline noun={kind} from={p.after} until={p.before}
            bars={coverage().months.map(({ month }) => ({ month, value: r.counts.get(month) ?? 0, to: link({ after: `${month}-01`, before: nextMonth(month) }) }))} />
          <div className="bar-head"><h2>{fmtNum(r.total)} {r.total === 1 ? kind.slice(0, -1) : kind}</h2>
            {(p.after || p.before) && <Link href={link({ after: undefined, before: undefined })}>clear dates</Link>}</div>
          {r.rows.map((x) => kind === "posts" ? <PostRow key={x.id} post={x as Post} words={r.words} /> : <CommentRow key={x.id} comment={x as Comment} words={r.words} />)}
          {!r.rows.length && <p className="empty">nothing matches. try fewer words or a wider date range.</p>}
          <div className="pager">
            {p.cursor && <Link href={link({})}>first page</Link>}
            {r.next && <Link href={link({ cursor: r.next })}>next page</Link>}
          </div>
        </>
      )}
    </div>
  );
}
