import type { Channel, PieceKind } from "./vocabulary";

// Which kinds of post each platform takes, and where on the account a post
// lands. Read by the server and by the screens that say where a post goes.

const FITS: Record<Channel, readonly PieceKind[]> = {
  instagram: ["photo_post", "carousel", "reel", "story"],
  facebook: ["photo_post", "carousel", "reel", "story"],
  linkedin: ["photo_post", "carousel", "reel"],
  tiktok: ["photo_post", "carousel", "reel"],
  youtube: ["reel"],
  pinterest: ["photo_post", "carousel", "reel"],
  google_business: ["photo_post", "carousel"],
  whatsapp: [],
  reddit: [],
};

export function takes(channel: Channel, kind: PieceKind): boolean {
  return FITS[channel].includes(kind);
}

// A Page, a board, a location, or a LinkedIn profile or company page.
// Facebook, Pinterest and Google refuse a post without one.
export const PLACED: readonly Channel[] = ["facebook", "linkedin", "pinterest", "google_business"];
const PLACEMENT_REQUIRED: readonly Channel[] = ["facebook", "pinterest", "google_business"];

export function needsPlacement(channel: Channel): boolean {
  return PLACEMENT_REQUIRED.includes(channel);
}

export const OWN_PROFILE = "own_profile";

// These take one picture, so a carousel sends its cover.
export const ONE_PICTURE: readonly Channel[] = ["pinterest", "google_business"];
