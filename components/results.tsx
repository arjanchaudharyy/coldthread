import Link from "next/link";
import type { Comment, Post } from "@/lib/archive";
import { fmtDay, fmtNum, host, plural, safeUrl } from "@/lib/format";
import { OutIcon, ReplyIcon, ScoreIcon } from "./icons";
import { excerpt, Highlight } from "./text";

export const Author = ({ name }: { name: string }) =>
  name === "[deleted]" ? <span>[deleted]</span> : <Link href={`/u/${encodeURIComponent(name)}`} prefetch={false}>u/{name}</Link>;
export const Sub = ({ name }: { name: string }) => <Link href={`/r/${encodeURIComponent(name)}`} prefetch={false}>r/{name}</Link>;
export const Score = ({ n }: { n: number }) => <span className="ic" title={plural(n, "point")}><ScoreIcon />{fmtNum(n)}</span>;

export function PostRow({ post, words = [] }: { post: Post; words?: string[] }) {
  const site = host(post.url);
  const self = !site || post.selftext || /(^|\.)reddit\.com$/.test(site);
  return (
    <article className="row">
      <h3><Link href={`/post/${post.id}`} prefetch={false}><Highlight text={post.title || "(no title)"} words={words} /></Link></h3>
      {post.selftext && <p><Highlight text={excerpt(post.selftext, words)} words={words} /></p>}
      <div className="meta">
        <Sub name={post.subreddit} /><Author name={post.author} /><time>{fmtDay(post.created_utc)}</time>
        <Score n={post.score} />
        <span className="ic" title={plural(post.num_comments, "comment")}><ReplyIcon />{fmtNum(post.num_comments)}</span>
        {!self && safeUrl(post.url) && <a className="ic" href={post.url} target="_blank" rel="noopener noreferrer nofollow">{site}<OutIcon /></a>}
        {post.over_18 && <span className="tag">nsfw</span>}
      </div>
    </article>
  );
}

export function CommentRow({ comment, words = [] }: { comment: Comment; words?: string[] }) {
  const to = `/post/${comment.link_id.slice(3)}#${comment.id}`;
  return (
    <article className="row">
      {/* A plain link: client navigation does not set :target, which marks the comment. */}
      <p className="body"><a href={to}><Highlight text={excerpt(comment.body, words, 420) || "(empty)"} words={words} /></a></p>
      <div className="meta">
        <Sub name={comment.subreddit} /><Author name={comment.author} /><time>{fmtDay(comment.created_utc)}</time>
        <Score n={comment.score} />
        {comment.link_title && <span className="on">on {comment.link_title}</span>}
      </div>
    </article>
  );
}
