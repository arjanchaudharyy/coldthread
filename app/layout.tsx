import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { connection } from "next/server";
import { Nav } from "@/components/nav";
import { hasArchive } from "@/lib/archive";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "coldthread", template: "%s · coldthread" },
  description: "Search Reddit posts and comments by word, user, subreddit and date.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  await connection();
  const archive = hasArchive();
  return (
    <html lang="en" className={GeistSans.className}>
      <body>
        <Nav archive={archive} />
        <main>{children}</main>
        <footer><div className="wrap">not affiliated with reddit. {archive ? "data from the public pushshift and arctic shift dumps." : "searches are answered by pullpush.io, a public archive."}</div></footer>
      </body>
    </html>
  );
}
