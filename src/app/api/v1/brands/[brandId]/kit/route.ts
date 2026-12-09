import { brandKitInput } from "@/core/contracts";
import { defineRoute } from "@/server/route";
import { updateBrandKit } from "@/server/services/brandKit";

export const PATCH = defineRoute({ access: ({ brandId }) => brandId, input: brandKitInput, handler: ({ params, input }) => updateBrandKit(params.brandId, input) });
