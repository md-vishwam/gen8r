import { z } from "zod";
import { defineRoute } from "@/server/route";
import { listPieces, makeSet } from "@/server/services/pieces";

const listInput = z.object({ run: z.coerce.number().int().min(1).optional() });
const makeInput = z.object({ run: z.coerce.number().int().min(1).default(1) });

export const GET = defineRoute({ access: ({ brandId }) => brandId, input: listInput, handler: ({ params, input }) => listPieces(params.brandId, input.run) });
export const POST = defineRoute({ access: ({ brandId }) => brandId, input: makeInput, handler: ({ params, input }) => makeSet(params.brandId, input.run) });
