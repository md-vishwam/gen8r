import { z } from "zod";
import { brandOfPiece } from "@/server/auth/access";
import { defineRoute } from "@/server/route";
import { setPostTime } from "@/server/services/pieces";

const timeInput = z.object({ at: z.iso.datetime({ offset: true }) });

export const POST = defineRoute({ access: ({ pieceId }) => brandOfPiece(pieceId), input: timeInput, handler: ({ params, input }) => setPostTime(params.pieceId, new Date(input.at)) });
