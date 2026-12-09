import { connectInput } from "@/core/contracts";
import { defineRoute } from "@/server/route";
import { connectChannel, disconnectChannel, listChannels } from "@/server/services/publishing";

export const GET = defineRoute({ access: ({ brandId }) => brandId, handler: ({ params }) => listChannels(params.brandId) });
export const POST = defineRoute({ access: ({ brandId }) => brandId, input: connectInput, handler: ({ params, input }) => connectChannel(params.brandId, input.channel) });
export const DELETE = defineRoute({ access: ({ brandId }) => brandId, input: connectInput, handler: ({ params, input }) => disconnectChannel(params.brandId, input.channel) });
