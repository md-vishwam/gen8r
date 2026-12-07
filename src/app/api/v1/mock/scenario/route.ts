import { z } from "zod";
import { getScenario, setScenario } from "@/engine/mock/scenario";
import { defineRoute } from "@/server/route";

const scenarioInput = z
  .object({
    speed: z.enum(["real", "fast", "instant"]),
    website: z.enum(["readable", "chaotic", "none"]),
    photos: z.enum(["all_usable", "some_rejected"]),
    publish: z.enum(["confirmed", "rejected"]),
  })
  .partial();

export const GET = defineRoute({ access: "dev", handler: async () => getScenario() });
export const POST = defineRoute({ access: "dev", input: scenarioInput, handler: async ({ input }) => setScenario(input) });
