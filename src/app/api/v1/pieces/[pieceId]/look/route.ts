import { pickLookInput } from "@/core/contracts";
import { defineRoute } from "@/server/route";
import { pickLook } from "@/server/services/pieces";
import { brandOfPiece } from "@/server/auth/access";

export const POST = defineRoute({ access: ({ pieceId }) => brandOfPiece(pieceId), input: pickLookInput, handler: ({ params, input }) => pickLook(params.pieceId, input.lookId) });
