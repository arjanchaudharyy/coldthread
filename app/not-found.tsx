import Link from "next/link";
export default function NotFound() {
  return <div className="wrap page"><h1 className="title">not found</h1><p className="lede">try a search. <Link className="blue" href="/search?source=live">search live</Link></p></div>;
}
