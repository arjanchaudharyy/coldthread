import Link from "next/link";
import { SearchIcon } from "@/components/icons";
import { Timeline } from "@/components/timeline";
import { coverage, totals } from "@/lib/archive";
import { fmtCompact, fmtMonth, fmtNum, href, nextMonth } from "@/lib/format";

export default function Home() {
  const c = coverage();
  const subs = totals("subreddits", { limit: 12 });
  const bars = c.months.map((m) => ({
    month: m.month, value: m.posts + m.comments,
    to: href("/search", { after: `${m.month}-01`, before: nextMonth(m.month) }),
  }));
  return (
    <>
      <section className="wrap hero">
        <h1>search old reddit</h1>
        {c.first && c.last && <p>{fmtCompact(c.posts)} posts and {fmtCompact(c.comments)} comments, {fmtMonth(c.first)} to {fmtMonth(c.last)}</p>}
        <form className="find" action="/search">
          <input name="q" placeholder="words, or &quot;an exact phrase&quot;" aria-label="Search words" autoComplete="off" autoFocus />
          <button><SearchIcon />search</button>
        </form>
      </section>
      <section className="wrap"><Timeline bars={bars} noun="posts and comments" tall /></section>
      <section className="wrap page">
        <div className="bar-head"><h2>biggest subreddits</h2><Link href="/subreddits">see all</Link></div>
        <ul className="grid">
          {subs.map((s) => (
            <li key={s.name}><Link href={`/r/${encodeURIComponent(s.name)}`}><b>r/{s.name}</b><span>{fmtNum(s.posts)} posts</span><span>{fmtNum(s.comments)} comments</span></Link></li>
          ))}
        </ul>
      </section>
    </>
  );
}
