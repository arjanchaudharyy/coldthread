"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Mark } from "./icons";

const LINKS = [["/search", "search"], ["/subreddits", "subreddits"], ["/users", "users"], ["/docs", "api"]] as const;

/** Only search works without a local database, so the other links are left out. */
export function Nav({ archive }: { archive: boolean }) {
  const path = usePathname();
  const [hidden, setHidden] = useState(false);
  const last = useRef(0);
  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      if (Math.abs(y - last.current) < 6) return;
      setHidden(y > last.current && y > 80);
      last.current = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return (
    <header className="nav" data-hidden={hidden || undefined}>
      <div className="wrap nav-in">
        <Link href="/" className="brand"><Mark />coldthread</Link>
        <nav aria-label="Main">
          {(archive ? LINKS : LINKS.slice(0, 1)).map(([to, label]) => (
            <Link key={to} href={to} aria-current={path.startsWith(to) ? "page" : undefined}>{label}</Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
