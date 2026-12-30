import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { countBy, countOverTime, coverage, hasArchive, search, total, type Comment, type Post } from "@/lib/archive";
import { fmtDay, fmtNum, href, nextMonth } from "@/lib/format";
import type { Filters, Kind } from "@/lib/query";
import { CommentRow, PostRow } from "./results";
import { Timeline } from "./timeline";

/** One page shape for both r/name and u/name. */
export function Profile({ type, name, kind }: { type: "r" | "u"; name: string; kind: Kind }) {
  if (!hasArchive()) redirect(href("/search", { source: "live", kind, [type === "r" ? "subreddit" : "author"]: name }));
  const t = total(type === "r" ? "subreddits" : "users", name);
  if (!t) notFound();
  const key = type === "r" ? "subreddit" : "author";
  const f: Filters = { kind, words: [], sort: "desc", limit: 15, [key]: t.name };
  const counts = new Map(countOverTime(f, "month").map((c) => [c.date, c.count]));
  const bars = coverage().months.map(({ month }) => ({
    month, value: counts.get(month) ?? 0,
    to: href("/search", { kind, [key]: t.name, after: `${month}-01`, before: nextMonth(month) }),
  }));
  const other = type === "r" ? "author" : "subreddit";
  const top = countBy(f, other, 13).filter((r) => r.name !== "[deleted]").slice(0, 12);
  const { rows } = search(f);
  const self = `/${type}/${encodeURIComponent(t.name)}`;
  return (
    <div className="wrap page">
      <h1 className="title">{type}/{t.name}</h1>
      <p className="lede">{fmtNum(t.posts)} posts and {fmtNum(t.comments)} comments, {fmtDay(t.first_utc)} to {fmtDay(t.last_utc)}</p>
      <div className="tabs">
        {(["posts", "comments"] as const).map((k) => (
          <Link key={k} href={href(self, { kind: k === "posts" ? undefined : k })} aria-current={k === kind ? "true" : undefined}>{k}</Link>
        ))}
      </div>
      <Timeline bars={bars} noun={kind} />
      <div className="split">
        <section>
          <div className="bar-head"><h2>latest {kind}</h2><Link href={href("/search", { kind, [key]: t.name })}>search all</Link></div>
          {rows.length ? rows.map((r) => kind === "posts" ? <PostRow key={r.id} post={r as Post} /> : <CommentRow key={r.id} comment={r as Comment} />)
            : <p className="empty">no {kind} in the archive.</p>}
        </section>
        <aside>
          <h2>{type === "r" ? "most active people" : "most active in"}</h2>
          <ol className="rank">
            {top.map((r) => (
              <li key={r.name}><Link href={`/${type === "r" ? "u" : "r"}/${encodeURIComponent(r.name)}`} prefetch={false}>{r.name}</Link><span>{fmtNum(r.count)}</span></li>
            ))}
          </ol>
        </aside>
      </div>
    </div>
  );
}
