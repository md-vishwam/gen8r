import { ideaInput } from "@/core/contracts";
import { defineRoute } from "@/server/route";
import { listIdeas } from "@/server/services/ideas";
import { makeFromIdea } from "@/server/services/pieces";

export const GET = defineRoute({ access: ({ brandId }) => brandId, handler: ({ params }) => listIdeas(params.brandId) });
export const POST = defineRoute({ access: ({ brandId }) => brandId, input: ideaInput, handler: ({ params, input }) => makeFromIdea(params.brandId, input) });
