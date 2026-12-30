import Link from "next/link";
import { notFound } from "next/navigation";
import { hasArchive, totals } from "@/lib/archive";
import { fmtDay, fmtNum } from "@/lib/format";
import { SearchIcon } from "./icons";

export function Directory({ type, prefix }: { type: "r" | "u"; prefix?: string }) {
  if (!hasArchive()) notFound();
  const table = type === "r" ? "subreddits" : "users";
  const rows = totals(table, { prefix, limit: 100 });
  return (
    <div className="wrap page">
      <h1 className="title">{table}</h1>
      <form className="find small" action={`/${table}`}>
        <input name="prefix" defaultValue={prefix} placeholder={`${table === "users" ? "username" : "subreddit"} starts with`} aria-label="Name starts with" autoComplete="off" />
        <button aria-label="Find"><SearchIcon /></button>
      </form>
      {rows.length ? (
        <div className="scroll"><table>
          <thead><tr><th>name</th><th className="n">posts</th><th className="n">comments</th><th className="n">first seen</th><th className="n">last seen</th></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.name}>
              <td><Link href={`/${type}/${encodeURIComponent(r.name)}`} prefetch={false}>{type}/{r.name}</Link></td>
              <td className="n">{fmtNum(r.posts)}</td><td className="n">{fmtNum(r.comments)}</td>
              <td className="n">{fmtDay(r.first_utc)}</td><td className="n">{fmtDay(r.last_utc)}</td>
            </tr>
          ))}</tbody>
        </table></div>
      ) : <p className="empty">nothing starts with &ldquo;{prefix}&rdquo;.</p>}
    </div>
  );
}
