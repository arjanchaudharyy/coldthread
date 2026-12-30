import type { ReactNode } from "react";
import { safeUrl } from "@/lib/format";

/** Mark the search words inside plain text. */
export function Highlight({ text, words }: { text: string; words: string[] }) {
  if (!words.length) return <>{text}</>;
  const re = new RegExp(`(${words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "gi");
  return <>{text.split(re).map((s, i) => (i % 2 ? <mark key={i}>{s}</mark> : s))}</>;
}

/** A short part of the text around the first match. */
export function excerpt(text: string, words: string[], size = 280) {
  const flat = text.replace(/\s+/g, " ").trim();
  if (flat.length <= size) return flat;
  const low = flat.toLowerCase();
  const hits = words.map((w) => low.indexOf(w.toLowerCase())).filter((i) => i >= 0);
  const at = hits.length ? Math.min(...hits) : 0;
  const start = at > size / 2 ? flat.indexOf(" ", at - size / 3) + 1 : 0;
  return flat.slice(start, start + size).replace(/\s\S*$/, "");
}

const Out = ({ to, children }: { to: string; children: ReactNode }) => {
  const url = safeUrl(to);
  return url ? <a href={url} rel="noopener noreferrer nofollow ugc" target="_blank">{children}</a> : <>{children}</>;
};

function inline(s: string): ReactNode[] {
  const re = /\[([^\]\n]+)\]\((\S+?)(?:\s+"[^"]*")?\)|(https?:\/\/[^\s<>)\]]+)|\*\*([^*\n]+)\*\*|\*([^*\n]+)\*|`([^`\n]+)`/g;
  const out: ReactNode[] = [];
  let at = 0;
  for (const m of s.matchAll(re)) {
    if (m.index > at) out.push(s.slice(at, m.index));
    const [all, label, link, bare, bold, em, code] = m;
    const key = m.index;
    if (link) out.push(<Out key={key} to={link}>{label}</Out>);
    else if (bare) out.push(<Out key={key} to={bare}>{bare}</Out>);
    else if (bold) out.push(<strong key={key}>{bold}</strong>);
    else if (em) out.push(<em key={key}>{em}</em>);
    else out.push(<code key={key}>{code}</code>);
    at = m.index + all.length;
  }
  if (at < s.length) out.push(s.slice(at));
  return out;
}

/** Small markdown subset. It builds React elements only, so archive text can never become live HTML. */
export function Markdown({ text }: { text: string }) {
  const blocks = text.replace(/\r/g, "").split(/\n\s*\n/).filter((b) => b.trim());
  return (
    <div className="md">
      {blocks.map((b, i) => {
        const lines = b.split("\n");
        if (lines.every((l) => /^( {4}|\t)/.test(l))) return <pre key={i}>{lines.map((l) => l.replace(/^( {4}|\t)/, "")).join("\n")}</pre>;
        if (/^\s*>/.test(b)) return <blockquote key={i}>{inline(lines.map((l) => l.replace(/^\s*>\s?/, "")).join("\n"))}</blockquote>;
        if (lines.every((l) => /^\s*[*+-]\s+/.test(l))) return <ul key={i}>{lines.map((l, j) => <li key={j}>{inline(l.replace(/^\s*[*+-]\s+/, ""))}</li>)}</ul>;
        return <p key={i}>{inline(b)}</p>;
      })}
    </div>
  );
}
