import { publishInput } from "@/core/contracts";
import { defineRoute } from "@/server/route";
import { getPiece } from "@/server/services/pieces";
import { publishPiece } from "@/server/services/publishing";

export const POST = defineRoute({ input: publishInput, handler: ({ params, input }) => publishPiece(params.pieceId, input.channel, getPiece) });
