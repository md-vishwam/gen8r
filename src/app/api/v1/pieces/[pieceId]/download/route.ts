import { defineRoute } from "@/server/route";
import { getPiece } from "@/server/services/pieces";
import { recordDownload } from "@/server/services/publishing";

export const POST = defineRoute({ handler: ({ params }) => recordDownload(params.pieceId, getPiece) });
