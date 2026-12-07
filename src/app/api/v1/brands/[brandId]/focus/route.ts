import { focusInput } from "@/core/contracts";
import { defineRoute } from "@/server/route";
import { answerFocus } from "@/server/services/plan";

export const POST = defineRoute({ access: ({ brandId }) => brandId, input: focusInput, handler: ({ params, input }) => answerFocus(params.brandId, input) });
