import { OWN_PROFILE } from "@/core/destinations";
import type { PublishInput } from "../publisher";

// What each platform needs to know about a post, beyond its words and media.
// Postproxy keys these by platform name.

const TITLE_MOST = 100;

function shortTitle(title: string): string {
  return title.length <= TITLE_MOST ? title : `${title.slice(0, TITLE_MOST - 1).replace(/\s+\S*$/, "")}…`;
}

export function platformParams(input: Pick<PublishInput, "channel" | "kind" | "placementKey" | "title" | "isMadeWithAi">): Record<string, unknown> {
  const isReel = input.kind === "reel";
  const placement = input.placementKey;
  const format = input.kind === "story" ? "story" : isReel ? "reel" : "post";
  switch (input.channel) {
    case "instagram":
      return { format };
    case "facebook":
      return { format, page_id: placement };
    case "linkedin":
      return placement && placement !== OWN_PROFILE ? { organization_id: placement } : {};
    case "tiktok":
      return { format: isReel ? "video" : "image", made_with_ai: input.isMadeWithAi };
    case "youtube":
      return { title: shortTitle(input.title), privacy_status: "public", contains_synthetic_media: input.isMadeWithAi };
    case "pinterest":
      return { board_id: placement, title: shortTitle(input.title) };
    case "google_business":
      return { format: "standard", location_id: placement };
    default:
      return {};
  }
}

// Words over a platform's limit are cut at a word rather than refused.
const WORDS_MOST: Partial<Record<PublishInput["channel"], number>> = { pinterest: 500, google_business: 1500, tiktok: 2200, instagram: 2200, linkedin: 3000 };

export function captionFits(channel: PublishInput["channel"], caption: string): string {
  const most = WORDS_MOST[channel];
  if (!most || caption.length <= most) return caption;
  return `${caption.slice(0, most - 1).replace(/\s+\S*$/, "")}…`;
}
