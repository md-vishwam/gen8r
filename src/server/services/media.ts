import type { PieceRecord } from "@/core/contracts";
import { AppError } from "@/core/errors";
import type { Media } from "@/engine/publisher";
import { lookImage, slideImage } from "./images";
import { reelVideo } from "./reels";

// A reel goes up as the video the owner last saw, never one still being made.
export async function mediaFor(piece: PieceRecord): Promise<Media> {
  if (piece.kind === "photo_post" || piece.kind === "story") {
    const lookId = piece.pickedLookId ?? piece.looks[0]?.id;
    if (!lookId) throw new AppError("not_ready", "This post has no picture yet");
    return { pictures: [{ bytes: await lookImage(lookId), fileName: "post.jpg" }], video: null };
  }
  if (piece.kind === "carousel") {
    const slides = await Promise.all(piece.slideUrls.map((_, index) => slideImage(piece.id, index)));
    return { pictures: slides.map((bytes, index) => ({ bytes, fileName: `slide-${index + 1}.jpg` })), video: null };
  }
  if (piece.videoStatus !== "ready" || !piece.videoUrl) throw new AppError("not_ready", "The video is still being made");
  const renderId = new URL(piece.videoUrl, "http://local").searchParams.get("v");
  return { pictures: [], video: { bytes: await reelVideo(piece.id, renderId), fileName: "reel.mp4" } };
}
