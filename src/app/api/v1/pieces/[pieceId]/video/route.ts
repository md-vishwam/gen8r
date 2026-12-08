import { brandOfPiece } from "@/server/auth/access";
import { bytesResponse } from "@/server/bytes";
import { defineRoute } from "@/server/route";
import { reelVideo } from "@/server/services/reels";

export const GET = defineRoute({
  access: ({ pieceId }) => brandOfPiece(pieceId),
  handler: async ({ params, request }) => {
    const query = new URL(request.url).searchParams;
    const video = await reelVideo(params.pieceId, query.get("v"));
    return bytesResponse(request, video, { type: "video/mp4", fileName: "gen8r-reel.mp4", download: query.has("download") });
  },
});
