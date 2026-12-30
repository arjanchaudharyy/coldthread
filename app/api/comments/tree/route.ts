import { route } from "@/lib/http";
import { commentTree } from "@/lib/archive";
import { BadRequest, parseId } from "@/lib/query";

export const GET = route((get) => {
  const id = parseId(get("link_id"));
  if (id === undefined) throw new BadRequest("link_id is required.");
  return { data: commentTree(id) };
});
