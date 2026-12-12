import { connectInput } from "@/core/contracts";
import { defineRoute } from "@/server/route";
import { finishConnect } from "@/server/services/channels";

export const POST = defineRoute({ access: ({ brandId }) => brandId, input: connectInput, handler: ({ params, input }) => finishConnect(params.brandId, input.channel) });
