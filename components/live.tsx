"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { Comment, Post } from "@/lib/archive";
import { fmtNum, href } from "@/lib/format";
import { searchLive, type Live } from "@/lib/pullpush";
import type { Filters } from "@/lib/query";
import { CommentRow, PostRow } from "./results";

type Props = { filters: Filters; text?: string; first?: string; next: Record<string, string | undefined> };

/** Runs in the browser, because PullPush refuses requests from hosting providers. Give it a key per search. */
export function LiveResults({ filters: f, text, first, next }: Props) {
  const [r, setResult] = useState<Live>();
  useEffect(() => {
    let current = true;
    searchLive(f, text).then((v) => { if (current) setResult(v); });
    return () => { current = false; };
    // The key resets this component for each search, so it loads once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (!r) return <p className="empty wait" role="status">asking pullpush. this can take up to a minute.</p>;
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
