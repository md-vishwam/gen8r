import { z } from "zod";
import { defineRoute } from "@/server/route";
import { rejectPiece } from "@/server/services/pieces";

const rejectInput = z.object({ pieceId: z.string(), restoreTo: z.enum(["draft", "approved"]).optional() });

export const POST = defineRoute({ access: ({ brandId }) => brandId, input: rejectInput, handler: ({ params, input }) => rejectPiece(params.brandId, input.pieceId, input.restoreTo) });
