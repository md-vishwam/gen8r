// How many photos a carousel's inner slides and a reel hold. A carousel adds
// its cover and closing slide to these, so ten slides at most in all.
import type { PieceKind } from "./vocabulary";

export const FRAME_LIMITS = { carousel: { least: 1, most: 8 }, reel: { least: 3, most: 8 } } as const;

// Carousels and reels are told in several photos; posts and stories in one.
export function hasFrames(kind: PieceKind): kind is keyof typeof FRAME_LIMITS {
  return kind in FRAME_LIMITS;
}

// How long each photo shows in a reel.
export const REEL_FRAME_SECONDS = 3;

// A first line for a photo added by hand: what was seen in it, cut at a word.
export function lineFor(subject: string | undefined | null, most = 60): string {
  const text = (subject ?? "").trim();
  if (text.length <= most) return text;
  const cut = text.slice(0, most);
  return cut.slice(0, cut.lastIndexOf(" ") > 0 ? cut.lastIndexOf(" ") : most).trim();
}
