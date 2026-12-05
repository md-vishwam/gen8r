import { pickLookInput } from "@/core/contracts";
import { defineRoute } from "@/server/route";
import { pickLook } from "@/server/services/pieces";

export const POST = defineRoute({ input: pickLookInput, handler: ({ params, input }) => pickLook(params.pieceId, input.lookId) });
