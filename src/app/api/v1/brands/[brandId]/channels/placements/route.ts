import { connectInput } from "@/core/contracts";
import { defineRoute } from "@/server/route";
import { placementsFor } from "@/server/services/channels";

export const GET = defineRoute({ access: ({ brandId }) => brandId, input: connectInput, handler: ({ params, input }) => placementsFor(params.brandId, input.channel) });
