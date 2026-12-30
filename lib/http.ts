import { countBy, countOverTime, byIds, hasArchive, search, totals, type Frequency } from "./archive";
import { BadRequest, parseFilters, parseId, type Kind } from "./query";

type Handler = (get: (k: string) => string | undefined, req: Request) => unknown;

/** Same envelope as the Arctic Shift API: { data } on success, { data: null, error } on failure. */
export const route = (fn: Handler) => async (req: Request) => {
  const q = new URL(req.url).searchParams;
  const headers = { "access-control-allow-origin": "*" };
  if (!hasArchive()) return Response.json({ data: null, error: "This site has no local archive, so the API is off." }, { status: 503, headers });
  try {
    const out = await fn((k) => q.get(k) ?? undefined, req);
    return out instanceof Response ? out : Response.json(out, { headers });
  } catch (e) {
    if (e instanceof BadRequest) return Response.json({ data: null, error: e.message }, { status: 400, headers });
    console.error(e);
    return Response.json({ data: null, error: "The archive could not answer this request." }, { status: 500, headers });
  }
};

const count = (v: string | undefined, fallback: number, max: number) => {
  const n = v ? Number(v) : fallback;
  if (!Number.isInteger(n) || n < 1 || n > max) throw new BadRequest(`limit must be from 1 to ${max}.`);
  return n;
};

export const searchRoute = (kind: Kind) => route((get) => {
  const { rows, next } = search(parseFilters(kind, get));
  return { data: rows, next_cursor: next };
});

export const idsRoute = (kind: Kind) => route((get) => {
  const ids = (get("ids") ?? "").split(",").filter(Boolean).map((s) => parseId(s)!);
  if (!ids.length || ids.length > 500) throw new BadRequest("ids needs 1 to 500 ids, separated by commas.");
  return { data: byIds(kind, ids) };
});

export const aggregateRoute = (kind: Kind) => route((get) => {
  const by = get("aggregate");
  const f = parseFilters(kind, (k) => (k === "limit" || k === "sort" ? undefined : get(k)));
  if (by === "created_utc") {
    const freq = get("frequency") ?? "month";
    if (!["day", "month", "year"].includes(freq)) throw new BadRequest("frequency must be day, month or year.");
    return { data: countOverTime(f, freq as Frequency) };
  }
  if (by !== "author" && by !== "subreddit") throw new BadRequest("aggregate must be created_utc, author or subreddit.");
  const min = Number(get("min_count") ?? 0);
  if (!Number.isInteger(min) || min < 0) throw new BadRequest("min_count must be 0 or more.");
  return { data: countBy(f, by, count(get("limit"), 100, 1000), min).map((r) => ({ [by]: r.name, count: r.count })) };
});

export const totalsRoute = (table: "subreddits" | "users", prefixKey: string) => route((get) => ({
  data: totals(table, { prefix: get(prefixKey), limit: count(get("limit"), 25, 1000), sort: get("sort_type") }),
}));
