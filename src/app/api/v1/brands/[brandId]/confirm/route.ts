import { confirmInput } from "@/core/contracts";
import { defineRoute } from "@/server/route";
import { confirmUnderstanding } from "@/server/services/brands";

export const POST = defineRoute({ access: ({ brandId }) => brandId, input: confirmInput, handler: ({ params, input }) => confirmUnderstanding(params.brandId, input.offers) });
