import type { Metadata } from "next";
import { Profile } from "@/components/profile";

type Props = { params: Promise<{ name: string }>; searchParams: Promise<{ kind?: string }> };
export const generateMetadata = async ({ params }: Props): Promise<Metadata> => ({ title: `u/${decodeURIComponent((await params).name)}` });

export default async function Page({ params, searchParams }: Props) {
  return <Profile type="u" name={decodeURIComponent((await params).name)} kind={(await searchParams).kind === "comments" ? "comments" : "posts"} />;
}
