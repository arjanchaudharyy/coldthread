const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const month = new Intl.DateTimeFormat("en-GB", { month: "short", year: "numeric", timeZone: "UTC" });
const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });

export const fmtDay = (utc: number) => day.format(utc * 1000);
export const fmtMonth = (m: string) => month.format(new Date(`${m}-01T00:00:00Z`)).toLowerCase();
export const fmtNum = (n: number) => n.toLocaleString("en");
export const fmtCompact = (n: number) => compact.format(n).toLowerCase();
export const plural = (n: number, word: string) => `${fmtNum(n)} ${word}${n === 1 ? "" : "s"}`;
export const nextMonth = (m: string) => {
  const [y, n] = m.split("-").map(Number);
  return n === 12 ? `${y + 1}-01-01` : `${y}-${String(n + 1).padStart(2, "0")}-01`;
};
export const host = (url: string) => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return null; } };
export const safeUrl = (url: string) => (/^https?:\/\//i.test(url) ? url : null);
export const href = (path: string, params: Record<string, string | undefined>) => {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) q.set(k, v);
  const s = q.toString();
  return s ? `${path}?${s}` : path;
};
