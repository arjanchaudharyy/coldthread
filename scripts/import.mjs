// Load monthly Reddit dumps into the local database.
//   node scripts/import.mjs --from 2005-06 --to 2007-12 [--subreddits a,b] [--jobs 4] [--source URL_OR_DIR]
// Files are streamed. Nothing but the database is written to disk.
import zlib from "node:zlib";
import path from "node:path";
import { createReadStream, statfsSync } from "node:fs";
import { Readable } from "node:stream";
import { parseArgs } from "node:util";
import { openWriter, DB_PATH } from "../lib/db.mjs";
import { parsePost, parseComment } from "../lib/parse.mjs";

const { values: a } = parseArgs({ options: {
  from: { type: "string", default: "2005-06" }, to: { type: "string", default: "2007-12" },
  subreddits: { type: "string" }, jobs: { type: "string", default: "4" },
  source: { type: "string", default: "https://huggingface.co/datasets/Binxk/pushshift-reddit/resolve/main/original_dump" },
  "min-free-gb": { type: "string", default: "30" },
} });
const only = a.subreddits && new Set(a.subreddits.toLowerCase().split(",").map((s) => s.trim().replace(/^r\//, "")));
const db = openWriter();

const KINDS = {
  posts: { dir: "submissions", file: "RS", first: "2005-06", parse: parsePost,
    row: db.prepare("INSERT OR IGNORE INTO posts VALUES (?,?,?,?,?,?,?,?,?,?,?)"),
    fts: db.prepare("INSERT INTO posts_fts(rowid,title,selftext) VALUES (?,?,?)"), ftsArgs: (r) => [r[0], r[4], r[5]] },
  comments: { dir: "comments", file: "RC", first: "2005-12", parse: parseComment,
    row: db.prepare("INSERT OR IGNORE INTO comments VALUES (?,?,?,?,?,?,?,?)"),
    fts: db.prepare("INSERT INTO comments_fts(rowid,body) VALUES (?,?)"), ftsArgs: (r) => [r[0], r[6]] },
};

function months(from, to) {
  const out = [];
  let [y, m] = from.split("-").map(Number);
  for (;;) {
    const s = `${y}-${String(m).padStart(2, "0")}`;
    if (s > to) return out;
    out.push(s);
    if (++m > 12) { m = 1; y++; }
  }
}

async function open(url) {
  if (!/^https?:/.test(url)) return createReadStream(url);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return Readable.fromWeb(res.body);
}

function write(kind, rows) {
  db.exec("BEGIN");
  try {
    for (const r of rows) if (kind.row.run(...r).changes) kind.fts.run(...kind.ftsArgs(r));
    db.exec("COMMIT");
  } catch (e) { db.exec("ROLLBACK"); throw e; }
}

async function load(name, month) {
  const kind = KINDS[name];
  const src = await open(`${a.source}/${kind.dir}/${kind.file}_${month}.zst`);
  // Dumps use a long decode window, so the default limit is too small.
  const out = zlib.createZstdDecompress({ params: { [zlib.constants.ZSTD_d_windowLogMax]: 31 } });
  src.on("error", (e) => out.destroy(e));
  src.pipe(out);
  out.setEncoding("utf8");
  let rest = "", rows = 0, skipped = 0, batch = [];
  const take = (line) => {
    if (!line) return;
    let r = null;
    try {
      const o = JSON.parse(line);
      if (only && !only.has(String(o.subreddit).toLowerCase())) return;
      r = kind.parse(o);
    } catch { /* counted below */ }
    if (r) { batch.push(r); rows++; } else skipped++;
  };
  for await (const chunk of out) {
    const lines = (rest + chunk).split("\n");
    rest = lines.pop();
    for (const l of lines) take(l);
    if (batch.length >= 5000) { write(kind, batch); batch = []; }
  }
  take(rest);
  write(kind, batch);
  // A filtered import is not a full month, so it is not recorded as one.
  if (!only) db.prepare("INSERT OR REPLACE INTO imports VALUES (?,?,?,?)").run(name, month, rows, skipped);
  console.log(`${name} ${month}: ${rows} rows, ${skipped} skipped`);
}

const done = new Set(db.prepare("SELECT kind||month k FROM imports").all().map((r) => r.k));
const queue = months(a.from, a.to).flatMap((m) => Object.keys(KINDS)
  .filter((k) => m >= KINDS[k].first && !done.has(k + m)).map((k) => [k, m]));
console.log(`${queue.length} files to load`);
const failed = [];
await Promise.all(Array.from({ length: Number(a.jobs) }, async () => {
  for (let job; (job = queue.shift()); ) {
    const fs = statfsSync(path.dirname(DB_PATH));
    if ((fs.bavail * fs.bsize) / 1e9 < Number(a["min-free-gb"])) { failed.push([...job, "disk limit"]); continue; }
    try { await load(...job); } catch (e) { failed.push([...job, e.message]); }
  }
}));

console.log("building totals");
for (const [table, col] of [["subreddits", "subreddit"], ["users", "author"]]) {
  db.exec(`BEGIN; DELETE FROM ${table};
    INSERT INTO ${table} SELECT n, SUM(p), SUM(c), MIN(f), MAX(l) FROM (
      SELECT ${col} n, COUNT(*) p, 0 c, MIN(created_utc) f, MAX(created_utc) l FROM posts GROUP BY ${col}
      UNION ALL SELECT ${col}, 0, COUNT(*), MIN(created_utc), MAX(created_utc) FROM comments GROUP BY ${col}
    ) GROUP BY n COLLATE NOCASE; COMMIT;`);
}
db.exec("ANALYZE; PRAGMA wal_checkpoint(TRUNCATE);");
for (const f of failed) console.error("FAILED", ...f);
process.exitCode = failed.length ? 1 : 0;
