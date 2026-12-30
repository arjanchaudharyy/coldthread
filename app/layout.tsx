import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { connection } from "next/server";
import { Nav } from "@/components/nav";
import { hasArchive } from "@/lib/archive";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "coldthread", template: "%s · coldthread" },
  description: "Search old Reddit posts and comments.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  await connection();
  return (
    <html lang="en" className={GeistSans.className}>
      <body>
        <Nav />
        <main>{hasArchive() ? children : (
          <div className="wrap page"><h1 className="title">the archive is empty</h1><p className="lede">run <code>npm run import</code>, then reload.</p></div>
        )}</main>
        <footer><div className="wrap">not affiliated with reddit. data from the public pushshift and arctic shift dumps.</div></footer>
      </body>
    </html>
  );
}
