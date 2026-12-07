import { connectInput } from "@/core/contracts";
import { defineRoute } from "@/server/route";
import { connectChannel, listChannels } from "@/server/services/publishing";

export const GET = defineRoute({ access: ({ brandId }) => brandId, handler: ({ params }) => listChannels(params.brandId) });
export const POST = defineRoute({ access: ({ brandId }) => brandId, input: connectInput, handler: ({ params, input }) => connectChannel(params.brandId, input.channel) });
