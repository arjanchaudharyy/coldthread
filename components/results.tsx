import Link from "next/link";
import type { Comment, Post } from "@/lib/archive";
import { fmtDay, fmtNum, host, href, plural, safeUrl } from "@/lib/format";
import type { Kind } from "@/lib/query";
import { OutIcon, ReplyIcon, ScoreIcon } from "./icons";
import { excerpt, Highlight } from "./text";

type Named = { name: string; live?: Kind };
const at = (type: "r" | "u", { name, live }: Named) => live
  ? href("/search", { source: "live", kind: live, [type === "r" ? "subreddit" : "author"]: name })
  : `/${type}/${encodeURIComponent(name)}`;

export const Author = (p: Named) =>
  p.name === "[deleted]" ? <span>[deleted]</span> : <Link href={at("u", p)} prefetch={false}>u/{p.name}</Link>;
export const Sub = (p: Named) => <Link href={at("r", p)} prefetch={false}>r/{p.name}</Link>;
export const Score = ({ n }: { n: number }) => <span className="ic" title={plural(n, "point")}><ScoreIcon />{fmtNum(n)}</span>;

const REDDIT = "https://www.reddit.com/comments";
/** Live rows open on Reddit, because their threads are not in the local archive. */
function RowLink({ to, live, plain, children }: { to: string; live?: boolean; plain?: boolean; children: React.ReactNode }) {
  if (live) return <a href={to} target="_blank" rel="noopener noreferrer">{children}</a>;
  return plain ? <a href={to}>{children}</a> : <Link href={to} prefetch={false}>{children}</Link>;
}

export function PostRow({ post, words = [], live }: { post: Post; words?: string[]; live?: boolean }) {
  const site = host(post.url);
  const self = !site || post.selftext || /(^|\.)reddit\.com$/.test(site);
  return (
    <article className="row">
      <h3><RowLink to={live ? `${REDDIT}/${post.id}` : `/post/${post.id}`} live={live}><Highlight text={post.title || "(no title)"} words={words} /></RowLink></h3>
      {post.selftext && <p><Highlight text={excerpt(post.selftext, words)} words={words} /></p>}
      <div className="meta">
        <Sub name={post.subreddit} live={live ? "posts" : undefined} /><Author name={post.author} live={live ? "posts" : undefined} /><time>{fmtDay(post.created_utc)}</time>
        <Score n={post.score} />
        <span className="ic" title={plural(post.num_comments, "comment")}><ReplyIcon />{fmtNum(post.num_comments)}</span>
        {!self && safeUrl(post.url) && <a className="ic" href={post.url} target="_blank" rel="noopener noreferrer nofollow">{site}<OutIcon /></a>}
        {post.over_18 && <span className="tag">nsfw</span>}
      </div>
    </article>
  );
}

export function CommentRow({ comment, words = [], live }: { comment: Comment; words?: string[]; live?: boolean }) {
  const post = comment.link_id.slice(3);
  const to = live ? `${REDDIT}/${post}/_/${comment.id}` : `/post/${post}#${comment.id}`;
  return (
    <article className="row">
      {/* A plain link: client navigation does not set :target, which marks the comment. */}
      <p className="body"><RowLink to={to} live={live} plain><Highlight text={excerpt(comment.body, words, 420) || "(empty)"} words={words} /></RowLink></p>
      <div className="meta">
        <Sub name={comment.subreddit} live={live ? "comments" : undefined} /><Author name={comment.author} live={live ? "comments" : undefined} /><time>{fmtDay(comment.created_utc)}</time>
        <Score n={comment.score} />
        {comment.link_title && <span className="on">on {comment.link_title}</span>}
      </div>
    </article>
  );
}
