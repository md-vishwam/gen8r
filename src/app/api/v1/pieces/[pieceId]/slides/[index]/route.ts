import { jpeg } from "@/server/respond";
import { defineRoute } from "@/server/route";
import { slideImage } from "@/server/services/images";

export const GET = defineRoute({ handler: async ({ params }) => jpeg(await slideImage(params.pieceId, Number(params.index))) });
