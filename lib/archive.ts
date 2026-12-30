import "server-only";
import type { DatabaseSync, SQLInputValue } from "node:sqlite";
import { existsSync } from "node:fs";
import { DB_PATH, openReader } from "./db.mjs";
import type { Filters, Kind } from "./query";

const shared = globalThis as unknown as { archiveDb?: DatabaseSync };
export const hasArchive = () => existsSync(DB_PATH);
const db = () => (shared.archiveDb ??= openReader());
const all = <T>(sql: string, ...args: SQLInputValue[]) => db().prepare(sql).all(...args) as T[];
const one = <T>(sql: string, ...args: SQLInputValue[]) => db().prepare(sql).get(...args) as T | undefined;

export type Post = {
  id: string; author: string; subreddit: string; created_utc: number; title: string; selftext: string;
  url: string; score: number; num_comments: number; over_18: boolean; link_flair_text: string | null;
};
export type Comment = {
  id: string; link_id: string; parent_id: string; author: string; subreddit: string;
  created_utc: number; body: string; score: number; link_title?: string | null;
};
export type Total = { name: string; posts: number; comments: number; first_utc: number; last_utc: number };
type Raw = Record<string, SQLInputValue> & { id: number; created_utc: number };

const b36 = (n: number) => n.toString(36);
const toPost = (r: Raw): Post => {
  const { flair, over_18, id, ...rest } = r;
  return { ...rest, id: b36(id), over_18: !!over_18, link_flair_text: flair } as unknown as Post;
};
const toComment = (r: Raw): Comment => {
  const { post_id, parent_id, id, ...rest } = r;
  return {
    ...rest, id: b36(id), link_id: `t3_${b36(post_id as number)}`,
    parent_id: parent_id === null ? `t3_${b36(post_id as number)}` : `t1_${b36(parent_id as number)}`,
  } as unknown as Comment;
};

const convert = (kind: Kind): ((r: Raw) => Post | Comment) => (kind === "posts" ? toPost : toComment);

function where(f: Filters, withCursor = true) {
  const sql: string[] = [], args: SQLInputValue[] = [];
  const add = (s: string, ...v: SQLInputValue[]) => { sql.push(s); args.push(...v); };
  if (f.match) add(`t.id IN (SELECT rowid FROM ${f.kind}_fts WHERE ${f.kind}_fts MATCH ?)`, f.match);
  if (f.subreddit) add("t.subreddit = ?", f.subreddit);
  if (f.author) add("t.author = ?", f.author);
  if (f.after !== undefined) add("t.created_utc >= ?", f.after);
  if (f.before !== undefined) add("t.created_utc < ?", f.before);
  if (f.over18 !== undefined) add("t.over_18 = ?", f.over18 ? 1 : 0);
  if (f.postId !== undefined) add("t.post_id = ?", f.postId);
  if (f.parentId === null) sql.push("t.parent_id IS NULL");
  else if (f.parentId !== undefined) add("t.parent_id = ?", f.parentId);
  if (withCursor && f.cursor) add(`(t.created_utc, t.id) ${f.sort === "asc" ? ">" : "<"} (?, ?)`, ...f.cursor);
  return { sql: sql.length ? `WHERE ${sql.join(" AND ")}` : "", args };
}

export function search(f: Filters): { rows: (Post | Comment)[]; next: string | null } {
  const w = where(f);
  const from = f.kind === "posts" ? "t.* FROM posts t"
    : "t.*, (SELECT title FROM posts WHERE id = t.post_id) link_title FROM comments t";
  const rows = all<Raw>(`SELECT ${from} ${w.sql} ORDER BY t.created_utc ${f.sort}, t.id ${f.sort} LIMIT ?`, ...w.args, f.limit + 1);
  const more = rows.length > f.limit;
  if (more) rows.pop();
  const last = rows.at(-1);
  return {
    rows: rows.map(convert(f.kind)),
    next: more && last ? `${last.created_utc}_${last.id}` : null,
  };
}

export type Frequency = "day" | "month" | "year";
/** Counts per period, oldest first. Grouping by day in SQL is much faster than formatting each row. */
export function countOverTime(f: Filters, freq: Frequency): { date: string; count: number }[] {
  const w = where(f, false);
  const days = all<{ d: number; n: number }>(`SELECT t.created_utc / 86400 d, COUNT(*) n FROM ${f.kind} t ${w.sql} GROUP BY d ORDER BY d`, ...w.args);
  const len = { day: 10, month: 7, year: 4 }[freq];
  const out = new Map<string, number>();
  for (const { d, n } of days) {
    const key = new Date(d * 86400000).toISOString().slice(0, len);
    out.set(key, (out.get(key) ?? 0) + n);
  }
  return [...out].map(([date, count]) => ({ date, count }));
}

export function countBy(f: Filters, column: "author" | "subreddit", limit: number, minCount = 0) {
  const w = where(f, false);
  return all<{ name: string; count: number }>(
    `SELECT t.${column} name, COUNT(*) count FROM ${f.kind} t ${w.sql} GROUP BY t.${column} HAVING count >= ? ORDER BY count DESC LIMIT ?`,
    ...w.args, minCount, limit);
}

export const byIds = (kind: Kind, ids: number[]) =>
  all<Raw>(`SELECT * FROM ${kind} WHERE id IN (${ids.map(() => "?").join(",")})`, ...ids)
    .map(convert(kind));

export type Node = Comment & { replies: Node[]; orphan?: boolean };
export function commentTree(postId: number): Node[] {
  const nodes = new Map<string, Node>();
  for (const r of all<Raw>("SELECT * FROM comments WHERE post_id = ? ORDER BY score DESC, id", postId)) {
    const c = toComment(r);
    nodes.set(`t1_${c.id}`, { ...c, replies: [] });
  }
  const roots: Node[] = [];
  for (const n of nodes.values()) {
    const parent = nodes.get(n.parent_id);
    if (parent) parent.replies.push(n);
    else { if (n.parent_id.startsWith("t1_")) n.orphan = true; roots.push(n); }
  }
  return roots;
}

export function totals(table: "subreddits" | "users", o: { prefix?: string; limit?: number; sort?: string } = {}) {
  const p = o.prefix?.trim().replace(/^\/?[ru]\//i, "");
  const order = o.sort === "name" ? "name ASC" : "posts + comments DESC";
  const esc = p?.replace(/[\\%_]/g, "\\$&");
  return all<Total>(`SELECT * FROM ${table} WHERE name <> '[deleted]' ${esc ? "AND name LIKE ? ESCAPE '\\'" : ""} ORDER BY ${order} LIMIT ?`,
    ...(esc ? [`${esc}%`] : []), o.limit ?? 25);
}
export const total = (table: "subreddits" | "users", name: string) =>
  one<Total>(`SELECT * FROM ${table} WHERE name = ?`, name);

export type Month = { month: string; posts: number; comments: number };
export function coverage() {
  const months = all<Month>(`SELECT month, SUM(CASE kind WHEN 'posts' THEN rows ELSE 0 END) posts,
    SUM(CASE kind WHEN 'comments' THEN rows ELSE 0 END) comments FROM imports GROUP BY month ORDER BY month`);
  return {
    months, posts: months.reduce((s, m) => s + m.posts, 0), comments: months.reduce((s, m) => s + m.comments, 0),
    first: months[0]?.month, last: months.at(-1)?.month,
  };
}
