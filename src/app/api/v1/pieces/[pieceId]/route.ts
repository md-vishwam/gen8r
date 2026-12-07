import { editPieceInput } from "@/core/contracts";
import { defineRoute } from "@/server/route";
import { editPiece, getPiece } from "@/server/services/pieces";
import { brandOfPiece } from "@/server/auth/access";

export const GET = defineRoute({ access: ({ pieceId }) => brandOfPiece(pieceId), handler: ({ params }) => getPiece(params.pieceId) });
export const PATCH = defineRoute({ access: ({ pieceId }) => brandOfPiece(pieceId), input: editPieceInput, handler: ({ params, input }) => editPiece(params.pieceId, input) });
