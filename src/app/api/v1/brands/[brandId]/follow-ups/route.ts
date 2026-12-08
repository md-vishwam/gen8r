import { followUpsInput } from "@/core/contracts";
import { defineRoute } from "@/server/route";
import { answerFollowUps } from "@/server/services/brands";

export const POST = defineRoute({ access: ({ brandId }) => brandId, input: followUpsInput, handler: ({ params, input }) => answerFollowUps(params.brandId, input) });
