import { imageSettingsInput } from "@/core/contracts";
import { defineRoute } from "@/server/route";
import { imageSettings, updateImageSettings } from "@/server/services/sourcing";

export const GET = defineRoute({ access: ({ brandId }) => brandId, handler: ({ params }) => imageSettings(params.brandId) });
export const PATCH = defineRoute({ access: ({ brandId }) => brandId, input: imageSettingsInput, handler: ({ params, input }) => updateImageSettings(params.brandId, input) });
