import type { Channel } from "@/core/vocabulary";

// The seam to whatever puts a post on a platform; the pretend and real
// publishers share it. A hand-off is not publishing: only the platform's own
// answer (check) moves a post to live or refused. publish is never retried,
// as the provider cannot tell a repeat from a new post.

export type Picture = { bytes: Buffer; fileName: string };
export type Media = { pictures: Picture[]; video: Picture | null };
export type Link = { profileKey: string | null; handle: string };
export type Outcome = { state: "waiting" | "live" | "refused"; permalink: string | null };

// The provider turned the hand-off away, so nothing was posted.
export class NotPosted extends Error {}

export interface Publisher {
  readonly postsVideo: boolean;
  readonly connects: readonly Channel[];
  readonly postsTo: readonly Channel[];
  link(channel: Channel, brandName: string): Promise<Link>;
  publish(input: { channel: Channel; profileKey: string | null; caption: string; media: Media }): Promise<{ postKey: string }>;
  check(postKey: string): Promise<Outcome>;
}
