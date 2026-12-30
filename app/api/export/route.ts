import { route } from "@/lib/http";
import { search } from "@/lib/archive";
import { BadRequest, parseFilters } from "@/lib/query";

const MAX_ROWS = 50_000;
const COLUMNS = {
  posts: ["id", "created_utc", "subreddit", "author", "title", "selftext", "url", "score", "num_comments", "over_18"],
  comments: ["id", "created_utc", "subreddit", "author", "body", "score", "link_id", "parent_id"],
};
// A leading apostrophe stops spreadsheets from running archive text as a formula.
const cell = (v: unknown) => {
  const s = typeof v === "string" && /^[=+\-@\t\r]/.test(v) ? `'${v}` : String(v ?? "");
  return /[",\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
};

export const GET = route((get) => {
  const kind = get("kind") === "comments" ? "comments" : "posts";
  const format = get("format") ?? "jsonl";
  if (format !== "csv" && format !== "jsonl") throw new BadRequest("format must be csv or jsonl.");
  const f = { ...parseFilters(kind, (k) => (k === "limit" || k === "cursor" ? undefined : get(k))), limit: 1000 };
  const cols = COLUMNS[kind];
  const enc = new TextEncoder();
  let cursor: string | null | undefined, sent = 0;
  const stream = new ReadableStream({
    start(c) { if (format === "csv") c.enqueue(enc.encode(cols.join(",") + "\n")); },
    pull(c) {
      const page = search({ ...f, cursor: cursor ? (cursor.split("_").map(Number) as [number, number]) : undefined });
      const lines = page.rows.map((r) => {
        const row = r as unknown as Record<string, unknown>;
        return format === "csv" ? cols.map((k) => cell(row[k])).join(",") : JSON.stringify(r);
      });
      if (lines.length) c.enqueue(enc.encode(lines.join("\n") + "\n"));
      sent += lines.length;
      cursor = page.next;
      if (!cursor || sent >= MAX_ROWS) c.close();
    },
  });
  return new Response(stream, { headers: {
    "content-type": format === "csv" ? "text/csv; charset=utf-8" : "application/x-ndjson",
    "content-disposition": `attachment; filename="${kind}.${format}"`,
  } });
});
