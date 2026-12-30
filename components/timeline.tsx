import Link from "next/link";
import { fmtMonth, fmtNum } from "@/lib/format";

export type Bar = { month: string; value: number; to: string };

/** One bar per month. Each bar links to that month, so the chart also works as a date filter. */
export function Timeline({ bars, noun, tall, from, until }: { bars: Bar[]; noun: string; tall?: boolean; from?: string; until?: string }) {
  if (!bars.length) return null;
  const max = Math.max(1, ...bars.map((b) => b.value));
  const narrowed = Boolean(from || until);
  return (
    <figure className={tall ? "timeline tall" : "timeline"} aria-label={`${noun} per month`}>
      <div className="bars">
        {bars.map((b) => {
          const inside = (!from || b.month >= from.slice(0, 7)) && (!until || `${b.month}-01` < until);
          return (
            <Link key={b.month} href={b.to} prefetch={false} className="bar" data-off={(narrowed && !inside) || undefined}
              aria-label={`${fmtMonth(b.month)}: ${fmtNum(b.value)} ${noun}`}>
              <span className="fill" style={{ height: b.value ? `max(2px, ${(b.value / max) * 100}%)` : 0 }} />
              <span className="tip"><b>{fmtNum(b.value)}</b> {noun}<br />{fmtMonth(b.month)}</span>
            </Link>
          );
        })}
      </div>
      <figcaption>
        {bars.map((b, i) => (
          <span key={b.month}>{b.month.endsWith("-01") || (i === 0 && !["11", "12"].includes(b.month.slice(5))) ? b.month.slice(0, 4) : ""}</span>
        ))}
      </figcaption>
    </figure>
  );
}
