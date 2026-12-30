import Link from "next/link";
export default function NotFound() {
  return <div className="wrap page"><h1 className="title">not in the archive</h1><p className="lede">it may be newer than the data here. <Link href="/search?source=live">search live instead</Link></p></div>;
}
