import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { OutIcon } from "@/components/icons";
import { Author, Score, Sub } from "@/components/results";
import { Markdown } from "@/components/text";
import { byIds, commentTree, hasArchive, type Node, type Post } from "@/lib/archive";
import { fmtDay, host, plural, safeUrl } from "@/lib/format";
import { parseId } from "@/lib/query";

type Props = { params: Promise<{ id: string }> };
async function load({ params }: Props) {
  if (!hasArchive()) notFound();
  let n: number | undefined;
  try { n = parseId((await params).id); } catch { /* handled as not found */ }
  return { n, post: n === undefined ? undefined : (byIds("posts", [n])[0] as Post | undefined) };
}
export async function generateMetadata(props: Props): Promise<Metadata> {
  return { title: (await load(props)).post?.title ?? "post" };
}

const size = (n: Node): number => 1 + n.replies.reduce((s, r) => s + size(r), 0);

function Thread({ node }: { node: Node }) {
  return (
    <details open className="comment" id={node.id}>
      <summary><Author name={node.author} /><Score n={node.score} /><time>{fmtDay(node.created_utc)}</time>
        {node.orphan && <span className="tag">parent missing</span>}
        <span className="count">{plural(size(node), "comment")}</span></summary>
      <Markdown text={node.body} />
      {node.replies.map((r) => <Thread key={r.id} node={r} />)}
    </details>
  );
}

export default async function PostPage(props: Props) {
  const { n, post } = await load(props);
  if (n === undefined) notFound();
  const tree = commentTree(n);
  if (!post && !tree.length) notFound();
  const found = tree.reduce((s, x) => s + size(x), 0);
  const site = post && host(post.url);
  return (
    <div className="wrap page narrow">
      {post ? (
        <>
          <h1 className="post-title">{post.title}</h1>
          <div className="meta"><Sub name={post.subreddit} /><Author name={post.author} /><time>{fmtDay(post.created_utc)}</time><Score n={post.score} />
            <a className="ic" href={`https://www.reddit.com/comments/${post.id}`} target="_blank" rel="noopener noreferrer">reddit<OutIcon /></a></div>
          {post.selftext ? <Markdown text={post.selftext} /> : safeUrl(post.url) && site && (
            <a className="outbound" href={post.url} target="_blank" rel="noopener noreferrer nofollow"><b>{site}</b><span>{post.url}</span><OutIcon /></a>
          )}
        </>
      ) : <><h1 className="post-title">this post is not in the archive</h1><p className="lede">its comments are.</p></>}
      <div className="bar-head"><h2>{plural(found, "comment")}</h2>{post && post.num_comments > found && <span>reddit counted {post.num_comments}</span>}</div>
      {tree.map((c) => <Thread key={c.id} node={c} />)}
      {!tree.length && <p className="empty">no comments in the archive.</p>}
    </div>
  );
}
