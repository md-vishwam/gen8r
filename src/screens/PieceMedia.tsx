import { words } from "@/copy/words";
import type { Piece } from "@/core/contracts";
import { PieceImage, PieceVideo, Slide, SlideStrip, VideoBeingMade } from "@/ui";

export function secondsUntil(moment: string | null): number {
  return moment ? Math.max(0, (new Date(moment).getTime() - Date.now()) / 1000) : 0;
}

// One piece, shown the way it will publish: a single image, or a strip to
// swipe for a carousel or a reel storyboard.
export function PieceMedia({ piece }: { piece: Piece }) {
  const alt = words.kinds[piece.kind];
  const tall = piece.kind === "story";
  if (!piece.isReady) return <PieceImage src={null} alt={alt} pendingLabel={words.making.pending} tall={tall} />;
  if (piece.kind === "photo_post" || tall) return <PieceImage src={piece.imageUrl} alt={alt} pendingLabel={words.making.pending} tall={tall} />;
  if (piece.videoUrl) return <PieceVideo src={piece.videoUrl} label={alt} />;
  if (piece.kind === "reel" && piece.videoStatus === "rendering") return <VideoBeingMade src={piece.slideUrls[0] ?? null} label={words.set.makingVideo(piece.isVideoUpdate)} />;
  return (
    <SlideStrip labels={words.set.slides}>
      {piece.slideUrls.map((url) => (
        <Slide key={url}>
          <PieceImage src={url} alt={alt} pendingLabel={words.making.pending} />
        </Slide>
      ))}
    </SlideStrip>
  );
}

type Tone = "muted" | "positive" | "caution" | "danger" | "signal";

export function pieceStatus(piece: Piece): { label: string; tone: Tone } | null {
  if (piece.status === "published") return { label: words.set.published, tone: "positive" };
  if (piece.status === "publishing") return { label: words.set.publishing, tone: "signal" };
  if (piece.status === "publish_failed") return { label: words.set.failed, tone: "danger" };
  if (piece.status === "approved") return { label: words.home.approved, tone: "positive" };
  if (piece.videoStatus === "rendering") return { label: words.set.videoRendering(secondsUntil(piece.videoReadyAt)), tone: "signal" };
  if (piece.videoStatus === "ready") return { label: words.set.videoReady, tone: "positive" };
  if (piece.videoStatus === "failed") return { label: words.set.videoFailed, tone: "caution" };
  return null;
}
