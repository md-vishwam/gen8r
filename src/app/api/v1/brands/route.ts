import { startRunInput } from "@/core/contracts";
import { defineRoute } from "@/server/route";
import { startRun } from "@/server/services/brands";

export const POST = defineRoute({ input: startRunInput, handler: ({ input }) => startRun(input) });
