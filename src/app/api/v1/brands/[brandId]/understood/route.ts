import { correctInput } from "@/core/contracts";
import { defineRoute } from "@/server/route";
import { correctUnderstood } from "@/server/services/brands";

export const POST = defineRoute({ access: ({ brandId }) => brandId, input: correctInput, handler: ({ params, input }) => correctUnderstood(params.brandId, input) });
