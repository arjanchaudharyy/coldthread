/** Turn one raw dump object into a database row. Returns null if the row is unusable. */
export function decodeId(v) {
  if (typeof v !== "string") return null;
  const s = v.replace(/^t\d_/, "").toLowerCase();
  if (!/^[0-9a-z]{1,10}$/.test(s)) return null;
  return parseInt(s, 36);
}

const int = (v) => (Number.isFinite(Number(v)) ? Math.trunc(Number(v)) : 0);
const text = (v) => (typeof v === "string" ? v : "");
// Old dumps store some text HTML-escaped. Decode &amp; last so nothing decodes twice.
/** @param {unknown} v @returns {string} */
export const unescape = (v) => text(v).replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

export function parsePost(o) {
  const id = decodeId(o.id);
  const created = int(o.created_utc);
  if (id === null || !created || !o.subreddit) return null;
  return [id, text(o.author) || "[deleted]", text(o.subreddit), created, unescape(o.title), unescape(o.selftext),
    unescape(o.url), int(o.score), int(o.num_comments), o.over_18 ? 1 : 0, text(o.link_flair_text) || null];
}

export function parseComment(o) {
  const id = decodeId(o.id);
  const post = decodeId(o.link_id);
  const created = int(o.created_utc);
  if (id === null || post === null || !created || !o.subreddit) return null;
  const parent = typeof o.parent_id === "string" && o.parent_id.startsWith("t1_") ? decodeId(o.parent_id) : null;
  return [id, post, parent, text(o.author) || "[deleted]", text(o.subreddit), created, unescape(o.body), int(o.score)];
}
