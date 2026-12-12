import type { Channel, PieceKind } from "@/core/vocabulary";

// The seam to whatever puts a post on a platform, shared by the pretend and
// real publishers. Only the platform's answer (check) moves a post to live or
// refused, and publish is never retried: a repeat would post twice.

export type Picture = { bytes: Buffer; fileName: string };
export type Media = { pictures: Picture[]; video: Picture | null };
export type Link = { profileKey: string | null; handle: string };
export type Placement = { key: string; name: string };
export type Outcome = { state: "waiting" | "live" | "refused"; permalink: string | null };

// Linking finishes at once or sends the owner off to sign in. groupKey is the
// provider's container for one brand's accounts.
export type LinkStart = { groupKey: string | null } & ({ state: "linked"; link: Link } | { state: "redirect"; url: string });

export type PublishInput = {
  channel: Channel;
  profileKey: string | null;
  placementKey: string | null;
  kind: PieceKind;
  caption: string;
  title: string;
  media: Media;
  isMadeWithAi: boolean;
};

// The provider turned the hand-off away, so nothing was posted.
export class NotPosted extends Error {}

export interface Publisher {
  readonly postsVideo: boolean;
  readonly connects: readonly Channel[];
  readonly postsTo: readonly Channel[];
  startLink(input: { channel: Channel; brandName: string; groupKey: string | null; returnUrl: string }): Promise<LinkStart>;
  finishLink(input: { channel: Channel; brandName: string; groupKey: string | null }): Promise<Link | null>;
  placements(input: { channel: Channel; profileKey: string | null }): Promise<Placement[]>;
  publish(input: PublishInput): Promise<{ postKey: string }>;
  check(postKey: string): Promise<Outcome>;
  // Live posts' latest numbers by post key; a post with none yet is left out.
  results(postKeys: string[]): Promise<Map<string, Record<string, number>>>;
}
