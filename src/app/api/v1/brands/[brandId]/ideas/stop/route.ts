import { stopIdeaInput } from "@/core/contracts";
import { defineRoute } from "@/server/route";
import { stopIdea } from "@/server/services/ideas";

export const POST = defineRoute({ access: ({ brandId }) => brandId, input: stopIdeaInput, handler: ({ params, input }) => stopIdea(params.brandId, input.runNumber) });
