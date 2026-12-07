import { jpeg } from "@/server/respond";
import { defineRoute } from "@/server/route";
import { slideImage } from "@/server/services/images";
import { brandOfPiece } from "@/server/auth/access";

export const GET = defineRoute({ access: ({ pieceId }) => brandOfPiece(pieceId), handler: async ({ params }) => jpeg(await slideImage(params.pieceId, Number(params.index))) });
