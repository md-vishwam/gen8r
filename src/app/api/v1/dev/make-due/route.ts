import { z } from "zod";
import { defineRoute } from "@/server/route";
import { makeDueSets } from "@/server/services/loop";

// "aheadDays" asks as if that many days had passed, so a demo can show the
// next set arriving without waiting for it.
const input = z.object({ aheadDays: z.number().int().min(0).max(30).default(0) });

export const POST = defineRoute({ access: "dev", input, handler: ({ input: { aheadDays } }) => makeDueSets(new Date(Date.now() + aheadDays * 86_400_000)) });
