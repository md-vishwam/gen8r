import { ideaInput } from "@/core/contracts";
import { defineRoute } from "@/server/route";
import { makeFromIdea } from "@/server/services/pieces";

export const POST = defineRoute({ access: ({ brandId }) => brandId, input: ideaInput, handler: ({ params, input }) => makeFromIdea(params.brandId, input) });
