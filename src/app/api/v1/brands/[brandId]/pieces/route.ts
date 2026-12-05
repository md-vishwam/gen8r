import { z } from "zod";
import { defineRoute } from "@/server/route";
import { listPieces, makeSet } from "@/server/services/pieces";

const weekInput = z.object({ week: z.coerce.number().int().min(1).max(52).default(1) });

export const GET = defineRoute({ input: weekInput, handler: ({ params, input }) => listPieces(params.brandId, input.week) });
export const POST = defineRoute({ input: weekInput, handler: ({ params, input }) => makeSet(params.brandId, input.week) });
