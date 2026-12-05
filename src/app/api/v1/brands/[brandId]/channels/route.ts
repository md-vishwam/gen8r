import { connectInput } from "@/core/contracts";
import { defineRoute } from "@/server/route";
import { connectChannel, listChannels } from "@/server/services/publishing";

export const GET = defineRoute({ handler: ({ params }) => listChannels(params.brandId) });
export const POST = defineRoute({ input: connectInput, handler: ({ params, input }) => connectChannel(params.brandId, input.channel) });
