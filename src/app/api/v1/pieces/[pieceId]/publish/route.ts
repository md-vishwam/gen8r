import { publishInput } from "@/core/contracts";
import { defineRoute } from "@/server/route";
import { getPiece } from "@/server/services/pieces";
import { publishPiece } from "@/server/services/publishing";
import { brandOfPiece } from "@/server/auth/access";

export const POST = defineRoute({ access: ({ pieceId }) => brandOfPiece(pieceId), input: publishInput, handler: ({ params, input }) => publishPiece(params.pieceId, input.channel, getPiece) });
