import { connectInput, connectStartInput, placementInput } from "@/core/contracts";
import { defineRoute } from "@/server/route";
import { choosePlacement, connectChannel, disconnectChannel, listChannels } from "@/server/services/channels";

export const GET = defineRoute({ access: ({ brandId }) => brandId, handler: ({ params }) => listChannels(params.brandId) });
export const POST = defineRoute({ access: ({ brandId }) => brandId, input: connectStartInput, handler: ({ params, input }) => connectChannel(params.brandId, input.channel, input.returnTo) });
export const PATCH = defineRoute({ access: ({ brandId }) => brandId, input: placementInput, handler: ({ params, input }) => choosePlacement(params.brandId, input.channel, input.placementKey) });
export const DELETE = defineRoute({ access: ({ brandId }) => brandId, input: connectInput, handler: ({ params, input }) => disconnectChannel(params.brandId, input.channel) });
