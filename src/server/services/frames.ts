import { AppError } from "@/core/errors";
import type { pieces } from "@/core/schema";
import type { StoryboardFrame } from "@/core/shapes";
import { FRAME_LIMITS, hasFrames, REEL_FRAME_SECONDS } from "@/core/storyboard";
import { listPhotos } from "./photos";

type PieceRow = typeof pieces.$inferSelect;

// The owner's own slides or reel photos, checked: the right number for the
// kind of post, and every photo one of the business's usable photos. A reel
// photo already in the video keeps its length.
export async function storyboardFrom(piece: PieceRow, frames: { photoId: string; line: string }[]): Promise<StoryboardFrame[]> {
  const kind = piece.kind;
  if (!hasFrames(kind)) throw new AppError("invalid_input", "This post has no slides", "frames");
  const { least, most } = FRAME_LIMITS[kind];
  if (frames.length < least || frames.length > most) throw new AppError("invalid_input", `Between ${least} and ${most} photos`, "frames");
  const usable = new Set((await listPhotos(piece.brandId)).filter((photo) => photo.verdict === "usable").map((photo) => photo.id));
  if (frames.some((frame) => !usable.has(frame.photoId))) throw new AppError("invalid_input", "That photo is not in this business's library", "frames");
  const lengths = new Map((piece.storyboard ?? []).map((frame) => [frame.photoId, frame.seconds]));
  const secondsOf = (photoId: string) => (piece.kind === "reel" ? (lengths.get(photoId) ?? REEL_FRAME_SECONDS) : 0);
  return frames.map((frame) => ({ photoId: frame.photoId, line: frame.line, seconds: secondsOf(frame.photoId) }));
}
