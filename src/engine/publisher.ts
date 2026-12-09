import type { Channel } from "@/core/vocabulary";

// The seam to whatever puts a post on a platform. The pretend publisher and the
// real one implement this one interface, so swapping them changes no screen,
// route or table.

export type Picture = { bytes: Buffer; fileName: string };

// The account a brand posts to once it connects. profileKey is the provider's
// own id for it; the pretend publisher has none.
export type Link = { profileKey: string | null; handle: string };

// Taking the hand-off is not publishing. Only the platform's own answer moves
// a post from waiting to live or refused.
export type Outcome = { state: "waiting" | "live" | "refused"; permalink: string | null };

// The provider turned the hand-off away, so nothing was posted and trying
// again cannot post twice.
export class NotPosted extends Error {}

export interface Publisher {
  readonly postsVideo: boolean;
  // The platforms an account can be linked on, and those a post can go to.
  readonly connects: readonly Channel[];
  readonly postsTo: readonly Channel[];
  link(channel: Channel, brandName: string): Promise<Link>;
  // Never retried: the provider cannot tell a repeat from a new post.
  publish(input: { channel: Channel; profileKey: string | null; caption: string; pictures: Picture[] }): Promise<{ postKey: string }>;
  check(postKey: string): Promise<Outcome>;
}
