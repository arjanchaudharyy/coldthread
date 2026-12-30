import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import path from "node:path";

export const DB_PATH = process.env.ARCHIVE_DB ?? path.join(process.cwd(), "data", "archive.db");

const SCHEMA = `
CREATE TABLE IF NOT EXISTS posts (
  id INTEGER PRIMARY KEY,
  author TEXT NOT NULL COLLATE NOCASE,
  subreddit TEXT NOT NULL COLLATE NOCASE,
  created_utc INTEGER NOT NULL,
  title TEXT NOT NULL,
  selftext TEXT NOT NULL,
  url TEXT NOT NULL,
  score INTEGER NOT NULL,
  num_comments INTEGER NOT NULL,
  over_18 INTEGER NOT NULL,
  flair TEXT
);
CREATE INDEX IF NOT EXISTS posts_time ON posts(created_utc);
CREATE INDEX IF NOT EXISTS posts_sub ON posts(subreddit, created_utc);
CREATE INDEX IF NOT EXISTS posts_author ON posts(author, created_utc);
CREATE VIRTUAL TABLE IF NOT EXISTS posts_fts USING fts5(title, selftext, content='posts', content_rowid='id');

CREATE TABLE IF NOT EXISTS comments (
  id INTEGER PRIMARY KEY,
  post_id INTEGER NOT NULL,
  parent_id INTEGER,
  author TEXT NOT NULL COLLATE NOCASE,
  subreddit TEXT NOT NULL COLLATE NOCASE,
  created_utc INTEGER NOT NULL,
  body TEXT NOT NULL,
  score INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS comments_time ON comments(created_utc);
CREATE INDEX IF NOT EXISTS comments_sub ON comments(subreddit, created_utc);
CREATE INDEX IF NOT EXISTS comments_author ON comments(author, created_utc);
CREATE INDEX IF NOT EXISTS comments_post ON comments(post_id);
CREATE VIRTUAL TABLE IF NOT EXISTS comments_fts USING fts5(body, content='comments', content_rowid='id');

-- One row per finished month. Partial months are absent, so a rerun repeats them safely.
CREATE TABLE IF NOT EXISTS imports (
  kind TEXT NOT NULL, month TEXT NOT NULL, rows INTEGER NOT NULL, skipped INTEGER NOT NULL,
  PRIMARY KEY (kind, month)
);
CREATE TABLE IF NOT EXISTS subreddits (
  name TEXT PRIMARY KEY COLLATE NOCASE, posts INTEGER NOT NULL, comments INTEGER NOT NULL,
  first_utc INTEGER NOT NULL, last_utc INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS users (
  name TEXT PRIMARY KEY COLLATE NOCASE, posts INTEGER NOT NULL, comments INTEGER NOT NULL,
  first_utc INTEGER NOT NULL, last_utc INTEGER NOT NULL
);
`;

export function openWriter() {
  mkdirSync(path.dirname(DB_PATH), { recursive: true });
  const db = new DatabaseSync(DB_PATH);
  db.exec("PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL; PRAGMA cache_size=-262144; PRAGMA busy_timeout=10000;");
  db.exec(SCHEMA);
  return db;
}

export function openReader() {
  const db = new DatabaseSync(DB_PATH, { readOnly: true });
  db.exec("PRAGMA busy_timeout=5000; PRAGMA cache_size=-65536; PRAGMA mmap_size=1073741824;");
  return db;
}
