import { focusInput } from "@/core/contracts";
import { defineRoute } from "@/server/route";
import { answerMonthlyQuestion } from "@/server/services/plan";

export const POST = defineRoute({ input: focusInput, handler: ({ params, input }) => answerMonthlyQuestion(params.brandId, input) });
