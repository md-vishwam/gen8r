import { answerInput } from "@/core/contracts";
import { defineRoute } from "@/server/route";
import { answer, getBrand } from "@/server/services/brands";

export const GET = defineRoute({ access: ({ brandId }) => brandId, handler: ({ params }) => getBrand(params.brandId) });
export const PATCH = defineRoute({ access: ({ brandId }) => brandId, input: answerInput, handler: ({ params, input }) => answer(params.brandId, input) });
