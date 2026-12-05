import { z } from "zod";
import { defineRoute } from "@/server/route";
import { approvePieces } from "@/server/services/pieces";

const approveInput = z.object({ week: z.number().int().min(1).max(52), pieceId: z.string().optional() });

export const POST = defineRoute({ input: approveInput, handler: ({ params, input }) => approvePieces(params.brandId, input.week, input.pieceId) });
