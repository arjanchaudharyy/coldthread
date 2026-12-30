import type { Metadata } from "next";
import { Directory } from "@/components/directory";

export const metadata: Metadata = { title: "users" };
export default async function Page({ searchParams }: { searchParams: Promise<{ prefix?: string }> }) {
  const { prefix } = await searchParams;
  return <Directory type="u" prefix={typeof prefix === "string" ? prefix : undefined} />;
}
