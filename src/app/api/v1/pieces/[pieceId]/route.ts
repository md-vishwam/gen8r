import { editPieceInput } from "@/core/contracts";
import { defineRoute } from "@/server/route";
import { editPiece, getPiece } from "@/server/services/pieces";

export const GET = defineRoute({ handler: ({ params }) => getPiece(params.pieceId) });
export const PATCH = defineRoute({ input: editPieceInput, handler: ({ params, input }) => editPiece(params.pieceId, input) });
