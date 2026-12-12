import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
import { brands, channels, deliveries, helpRequests, looks, photos, pieces, stepEvents } from "./schema";
import { CADENCES, CHANNELS, FOCUSES, IDEA_MAKES, IMAGE_PACKAGES, IMAGE_STYLES, LETTERINGS, REVIEW_MODES, UNDERSTOOD_KEYS, type ImagePackage, type ImageStyle } from "./vocabulary";
import { hashtagsFrom, MOST_HASHTAGS } from "./hashtags";

// API inputs are picked from the table definitions, so a field is validated
// under the name and type the schema gave it.

const brandFields = createInsertSchema(brands, {
  websiteUrl: (field) => field.trim().max(200),
  oneLine: (field) => field.trim().max(200),
});

export const startRunInput = brandFields
  .pick({ websiteUrl: true, oneLine: true })
  .refine((value) => Boolean(value.websiteUrl || value.oneLine), {
    message: "A website or one sentence is needed",
    path: ["websiteUrl"],
  });

export const answerInput = brandFields
  .pick({ audience: true, nextAction: true, voice: true })
  .partial();

export const correctInput = z.object({ key: z.enum(UNDERSTOOD_KEYS), value: z.string().trim().min(1).max(300) });

export const confirmInput = z.object({});

export const followUpsInput = z.object({
  answers: z.array(z.object({ id: z.string().max(8), answer: z.string().trim().max(200).nullable() })).max(3),
});

export const samplePhotosInput = z.object({
  sampleNames: z.array(z.string().max(60)).min(1).max(10),
});

export const pickLookInput = z.object({ lookId: z.string() });

const lookSpecFields = z.object({
  label: z.string().trim().max(40),
  headline: z.string().trim().min(1).max(60),
  emphasis: z.string().trim().max(30),
  subline: z.string().trim().max(70),
  placement: z.enum(["top", "bottom"]),
  font: z.enum(["serif", "sans"]),
  accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
});

// "lines" are a carousel's slide lines or a reel's frame lines, in order.
export const editPieceInput = z.object({
  caption: z.string().trim().max(600).optional(),
  spec: lookSpecFields.partial().optional(),
  frames: z
    .array(z.object({ photoId: z.string().max(40), line: z.string().trim().min(1).max(60) }))
    .max(8)
    .optional(),
  hashtags: z.array(z.string().max(60)).max(MOST_HASHTAGS).transform((tags) => hashtagsFrom(tags)).optional(),
});

// A Turnstile token is at most 2048 characters, by Cloudflare's own limit.
const humanToken = z.string().max(2048).optional();

export const keepInput = z.object({ email: z.email().max(200), humanToken });

export const signInInput = z.object({ email: z.email().max(200), returnTo: z.string().max(200).optional(), humanToken });

export const confirmLinkInput = z.object({ token: z.string().min(20).max(100) });

export const connectInput = z.object({ channel: z.enum(CHANNELS) });
// returnTo is the page the owner comes back to after signing in on the platform.
export const connectStartInput = connectInput.extend({ returnTo: z.string().max(200) });
export const placementInput = connectInput.extend({ placementKey: z.string().min(1).max(200) });

const colour = z.string().regex(/^#[0-9a-fA-F]{6}$/, "A colour like #7304CD");
export const brandKitInput = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  websiteUrl: z.string().trim().max(200).optional(),
  primaryColor: colour.optional(),
  accentColor: colour.optional(),
  lettering: z.enum(LETTERINGS).nullable().optional(),
});

// Packages are kept in the order they are used, whatever order they came in.
export const imageSettingsInput = z.object({
  packages: z
    .array(z.enum(IMAGE_PACKAGES))
    .max(IMAGE_PACKAGES.length)
    .transform((list) => IMAGE_PACKAGES.filter((item) => list.includes(item))),
  style: z.enum(IMAGE_STYLES),
  anchorPhotoId: z.string().max(40).nullable(),
});
export type ImageSettingsInput = z.infer<typeof imageSettingsInput>;
export type ImageSettings = { packages: ImagePackage[]; style: ImageStyle; anchorPhotoId: string | null; aiUsed: number; aiLimit: number };

// The accounts to post to; empty means every linked account the post fits.
export const publishInput = z.object({ channels: z.array(z.enum(CHANNELS)).max(CHANNELS.length).default([]) });

const dayText = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "A date like 2027-03-15");

export const focusInput = z.object({
  focus: z.enum(FOCUSES),
  focusNote: z.string().trim().max(200).optional(),
  focusDay: dayText.nullable().optional(),
  cadence: z.enum(CADENCES).optional(),
  hasReadyEmails: z.boolean().optional(),
});

export const reviewModeInput = z.object({ reviewMode: z.enum(REVIEW_MODES) });

export const ideaInput = z.object({
  thought: z.string().trim().min(3).max(280),
  photoIds: z.array(z.string().max(40)).max(10),
  make: z.enum(IDEA_MAKES).default("set"),
  // A day the posts build up to, such as a departure.
  eventDay: dayText.nullable().optional(),
});

export const stopIdeaInput = z.object({ runNumber: z.number().int().min(1) });

export const helpRequestInput = createInsertSchema(helpRequests, { note: (field) => field.trim().min(1).max(500) }).pick({ note: true, isCallRequested: true });
export type HelpRequestInput = z.infer<typeof helpRequestInput>;
export type HelpRequest = Wire<typeof helpRequests.$inferSelect>;

export type StartRunInput = z.infer<typeof startRunInput>;
export type AnswerInput = z.infer<typeof answerInput>;
export type CorrectInput = z.infer<typeof correctInput>;
export type FollowUpsInput = z.infer<typeof followUpsInput>;
export type EditPieceInput = z.infer<typeof editPieceInput>;
export type BrandKitInput = z.infer<typeof brandKitInput>;
export type FocusInput = z.infer<typeof focusInput>;
export type IdeaInput = z.infer<typeof ideaInput>;

// Server shapes: the stored row plus what the server works out on read.
// isMaking is only worked out when a brand is read on its own.
export type BrandRecord = Omit<typeof brands.$inferSelect, "emailStopKey"> & { isLearned: boolean; isMaking?: boolean; logoUrl: string | null };
export type PhotoRecord = typeof photos.$inferSelect & { url: string };
export type LookRecord = typeof looks.$inferSelect & { imageUrl: string };
export type ChannelRecord = typeof channels.$inferSelect;
export type PlatformRecord = { channel: (typeof CHANNELS)[number]; canConnect: boolean; canPost: boolean };
export type PlacementRecord = { key: string; name: string };
export type ConnectStartRecord = { links: ChannelRecord[]; redirectUrl: string | null };
export type DeliveryRecord = typeof deliveries.$inferSelect;
export type StepEventRecord = typeof stepEvents.$inferSelect;
export type PieceRecord = typeof pieces.$inferSelect & {
  isReady: boolean;
  // False for a reel while the publisher cannot post video: it is downloaded instead.
  canPost: boolean;
  videoStatus: "none" | "rendering" | "ready" | "failed";
  isVideoUpdate: boolean;
  videoUrl: string | null;
  imageUrl: string | null;
  slideUrls: string[];
  pickedLookId: string | null;
  looks: LookRecord[];
  deliveries: DeliveryRecord[];
};
export type FunnelRecord = { step: string; brands: number }[];
export type LoopRecord = { cadence: (typeof CADENCES)[number]; focus: (typeof FOCUSES)[number] | null; focusNote: string | null; focusDay: string | null; hasReadyEmails: boolean; isWaiting: boolean; nextSetAt: Date | null };
export type IdeaRecord = { runNumber: number; eventDay: string | null; stoppedAt: Date | null; createdAt: Date };

// What travels over the wire: the same shapes with dates as ISO strings.
export type Wire<Value> = Value extends Date
  ? string
  : Value extends (infer Item)[]
    ? Wire<Item>[]
    : Value extends object
      ? { [Key in keyof Value]: Wire<Value[Key]> }
      : Value;

export type Brand = Wire<BrandRecord>;
export type Photo = Wire<PhotoRecord>;
export type Look = Wire<LookRecord>;
export type ChannelLink = Wire<ChannelRecord>;
export type ConnectStart = Wire<ConnectStartRecord>;
export type Platform = PlatformRecord;
export type Delivery = Wire<DeliveryRecord>;
export type StepEvent = Wire<StepEventRecord>;
export type Piece = Wire<PieceRecord>;
export type Funnel = Wire<FunnelRecord>;
export type Idea = Wire<IdeaRecord>;
export type Loop = Wire<LoopRecord>;
