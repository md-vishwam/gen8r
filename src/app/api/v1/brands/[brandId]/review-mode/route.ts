import { reviewModeInput } from "@/core/contracts";
import { defineRoute } from "@/server/route";
import { setReviewMode } from "@/server/services/plan";

export const POST = defineRoute({ access: ({ brandId }) => brandId, input: reviewModeInput, handler: ({ params, input }) => setReviewMode(params.brandId, input.reviewMode) });
