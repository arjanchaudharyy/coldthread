import { route } from "@/lib/http";
import { coverage } from "@/lib/archive";
export const GET = route(() => ({ data: coverage() }));
