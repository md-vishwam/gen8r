import { defineRoute } from "@/server/route";
import { getPiece } from "@/server/services/pieces";
import { recordDownload } from "@/server/services/publishing";
import { brandOfPiece } from "@/server/auth/access";

export const POST = defineRoute({ access: ({ pieceId }) => brandOfPiece(pieceId), handler: ({ params }) => recordDownload(params.pieceId, getPiece) });
