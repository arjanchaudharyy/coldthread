import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasArchive } from "@/lib/archive";

export const metadata: Metadata = { title: "api" };
const ROUTES = [
  ["/api/posts/search", "query, title, selftext, subreddit, author, after, before, over_18, sort, limit, cursor", "/api/posts/search?subreddit=programming&title=lisp&limit=5"],
  ["/api/comments/search", "body, subreddit, author, link_id, parent_id, after, before, sort, limit, cursor", "/api/comments/search?author=spez&limit=5"],
  ["/api/comments/tree", "link_id", "/api/comments/tree?link_id=t3_61tiq"],
  ["/api/posts/ids", "ids", "/api/posts/ids?ids=61uvc"],
  ["/api/comments/ids", "ids", "/api/comments/ids?ids=c02khd5"],
  ["/api/posts/search/aggregate", "aggregate (created_utc, author, subreddit), frequency (day, month, year), limit, min_count, and all search filters", "/api/posts/search/aggregate?aggregate=author&subreddit=programming&limit=5"],
  ["/api/comments/search/aggregate", "same as above", "/api/comments/search/aggregate?aggregate=created_utc&frequency=month&author=spez"],
  ["/api/subreddits/search", "subreddit_prefix, sort_type=name, limit", "/api/subreddits/search?subreddit_prefix=pro"],
  ["/api/users/search", "author_prefix, sort_type=name, limit", "/api/users/search?author_prefix=sp"],
  ["/api/export", "kind (posts, comments), format (csv, jsonl), and all search filters. up to 50,000 rows", "/api/export?kind=posts&subreddit=lisp&format=csv"],
  ["/api/coverage", "none", "/api/coverage"],
];

export default function Docs() {
  if (!hasArchive()) notFound();
  return (
    <div className="wrap page narrow">
      <h1 className="title">api</h1>
      <p className="lede">json over http, no key. paths and parameters are modelled on the arctic shift api. some details differ.</p>
      {ROUTES.map(([path, params, example]) => (
        <section className="route" key={path}><h2>{path}</h2><p>{params}</p><a href={example}>{example}</a></section>
      ))}
      <h2 className="gap">notes</h2>
      <div className="md">
        <p>search text takes words, &quot;exact phrases&quot;, -excluded words, and OR.</p>
        <p>dates take 2007-03-15, an epoch time, or an offset such as 30d. all times are utc.</p>
        <p>limit is 1 to 100. to get the next page, send next_cursor back as cursor.</p>
        <p>not supported: url search, flair search, interactions, wikis, rules, time_series, md2html and fields.</p>
      </div>
    </div>
  );
}
