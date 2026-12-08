import { publishInput } from "@/core/contracts";
import { brandOfPiece } from "@/server/auth/access";
import { defineRoute } from "@/server/route";
import { picturesFor } from "@/server/services/images";
import { getPiece } from "@/server/services/pieces";
import { publishPiece } from "@/server/services/publishing";

export const POST = defineRoute({
  access: ({ pieceId }) => brandOfPiece(pieceId),
  input: publishInput,
  handler: ({ params, input }) => publishPiece(params.pieceId, input.channel, getPiece, picturesFor),
});
