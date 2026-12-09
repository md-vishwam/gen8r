import { z } from "zod";
import { defineRoute } from "@/server/route";
import { approvePieces } from "@/server/services/pieces";

const approveInput = z.object({ pieceId: z.string().optional(), timeZone: z.string().max(64).optional() });

export const POST = defineRoute({ access: ({ brandId }) => brandId, input: approveInput, handler: ({ params, input }) => approvePieces(params.brandId, input.pieceId, input.timeZone) });
