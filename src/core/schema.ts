import { sql } from "drizzle-orm";
import { boolean, integer, jsonb, pgTable, real, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import {
  CHANNELS,
  DELIVERY_STATUSES,
  FOCUSES,
  IMAGE_PACKAGES,
  IMAGE_STYLES,
  PHOTO_VERDICTS,
  PIECE_KINDS,
  LETTERINGS,
  PIECE_STATUSES,
  PLANS,
  RENDER_RUNNERS,
  RENDER_STATES,
  REVIEW_MODES,
  STEPS,
  TREATMENTS,
  UNDERSTANDING_SOURCES,
} from "./vocabulary";
import type { BusinessProfile, FollowUp, LookSpec, PhotoNotes, StoryboardFrame, UnderstoodItem } from "./shapes";

// Field names are written once, here, in camelCase. The database column is the
// snake_case form (drizzle `casing`), and the API and forms reuse the same key.

const id = () => text().primaryKey();
const moment = () => timestamp({ withTimezone: true });
const createdAt = () => moment().notNull().defaultNow();
const updatedAt = () => moment().notNull().defaultNow();

// A person, known by the email address they proved they own. An account is
// only ever made by keeping a brand, and it sits above its brands.
export const accounts = pgTable("accounts", {
  id: id(),
  email: text().notNull().unique(),
  lastSignedInAt: moment(),
  createdAt: createdAt(),
});

export const brands = pgTable("brands", {
  id: id(),
  name: text().notNull(),
  category: text().notNull(),
  websiteUrl: text(),
  oneLine: text(),
  understandingSource: text({ enum: UNDERSTANDING_SOURCES }).notNull(),
  understood: jsonb().$type<UnderstoodItem[]>().notNull(),
  profile: jsonb().$type<BusinessProfile>(),
  followUps: jsonb().$type<FollowUp[]>().notNull().default([]),
  audience: text(),
  nextAction: text(),
  voice: text(),
  primaryColor: text().notNull(),
  accentColor: text().notNull(),
  learnedAt: moment().notNull(),
  // Null while the business is still being read; the Learn screen waits on it.
  understoodAt: moment(),
  isUnderstandingConfirmed: boolean().notNull().default(false),
  accountId: text().references(() => accounts.id),
  plan: text({ enum: PLANS }).notNull().default("free"),
  reviewMode: text({ enum: REVIEW_MODES }).notNull().default("each_post"),
  focus: text({ enum: FOCUSES }),
  focusNote: text(),
  // The owner's time zone, taken from their device, so suggested posting
  // times land at a sensible hour for them.
  timeZone: text(),
  // The owner's own choices in the brand kit. Empty lettering follows the
  // website's font; an empty logo key falls back to the logo the website showed.
  lettering: text({ enum: LETTERINGS }),
  logoKey: text(),
  imagePackages: jsonb().$type<(typeof IMAGE_PACKAGES)[number][]>().notNull().default(["own"]),
  imageStyle: text({ enum: IMAGE_STYLES }).notNull().default("photo"),
  // The publishing provider's container for this brand's accounts, made the
  // first time an account is connected.
  providerGroupKey: text(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const photos = pgTable("photos", {
  id: id(),
  brandId: text().notNull().references(() => brands.id),
  fileName: text().notNull(),
  storageKey: text().notNull(),
  width: integer().notNull(),
  height: integer().notNull(),
  verdict: text({ enum: PHOTO_VERDICTS }).notNull(),
  rejectReason: text(),
  notes: jsonb().$type<PhotoNotes>(),
  // "own" is a photo the owner added; "ai" and "stock" were found for one lot.
  source: text({ enum: IMAGE_PACKAGES }).notNull().default("own"),
  // Who took a stock photo, as the library asks to be credited.
  credit: text(),
  // The one photo AI images are built around. At most one per brand.
  isAnchor: boolean().notNull().default(false),
  createdAt: createdAt(),
});

export const pieces = pgTable("pieces", {
  id: id(),
  brandId: text().notNull().references(() => brands.id),
  kind: text({ enum: PIECE_KINDS }).notNull(),
  status: text({ enum: PIECE_STATUSES }).notNull().default("draft"),
  runNumber: integer().notNull().default(1),
  caption: text().notNull(),
  // Without their "#"; joined onto the caption only when the post goes out.
  hashtags: jsonb().$type<string[]>().notNull().default([]),
  thought: text(),
  photoId: text().references(() => photos.id),
  storyboard: jsonb().$type<StoryboardFrame[]>(),
  readyAt: moment().notNull(),
  videoReadyAt: moment(),
  hasGen8rMark: boolean().notNull().default(true),
  // When an approved post goes out on its own. Empty until it is approved.
  goesOutAt: moment(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const looks = pgTable("looks", {
  id: id(),
  brandId: text().notNull().references(() => brands.id),
  pieceId: text().notNull().references(() => pieces.id),
  treatment: text({ enum: TREATMENTS }).notNull(),
  spec: jsonb().$type<LookSpec>().notNull(),
  isPicked: boolean().notNull().default(false),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const channels = pgTable("channels", {
  id: id(),
  brandId: text().notNull().references(() => brands.id),
  channel: text({ enum: CHANNELS }).notNull(),
  handle: text().notNull(),
  // The publishing provider's own id for the account. Empty for pretend links.
  providerProfileKey: text(),
  // Where on the account posts land: a Page, a board, a location or a company
  // page. Empty until chosen, for platforms that have them.
  placementKey: text(),
  placementName: text(),
  createdAt: createdAt(),
});

export const deliveries = pgTable("deliveries", {
  id: id(),
  brandId: text().notNull().references(() => brands.id),
  pieceId: text().notNull().references(() => pieces.id),
  channel: text({ enum: CHANNELS }).notNull(),
  status: text({ enum: DELIVERY_STATUSES }).notNull(),
  rejectReason: text(),
  // The provider's id for the post. Empty when the hand-off's answer was lost.
  providerPostKey: text(),
  permalink: text(),
  checkedAt: moment(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

// One attempt at a reel's video. inputKey sums up what it was made from, so a
// change to the storyboard, the brand or the mark calls for a new video, and
// only one attempt per input can be under way or done at a time.
export const renders = pgTable(
  "renders",
  {
    id: id(),
    brandId: text().notNull().references(() => brands.id),
    pieceId: text().notNull().references(() => pieces.id),
    inputKey: text().notNull(),
    runner: text({ enum: RENDER_RUNNERS }).notNull(),
    state: text({ enum: RENDER_STATES }).notNull().default("rendering"),
    videoKey: text(),
    failReason: text(),
    encodeSeconds: real(),
    checkedAt: moment(),
    finishedAt: moment(),
    createdAt: createdAt(),
  },
  (table) => [uniqueIndex("renders_one_live_per_input").on(table.pieceId, table.inputKey).where(sql`state <> 'failed'`)],
);

// One row per lot of posts. Claiming the row is what makes a lot: a second
// request for the same lot finds it taken and makes nothing.
export const runs = pgTable(
  "runs",
  {
    id: id(),
    brandId: text().notNull().references(() => brands.id),
    runNumber: integer().notNull(),
    // Set when making the lot failed; the lot can be claimed again later.
    failedAt: moment(),
    // The day an idea builds up to, such as a departure, as YYYY-MM-DD in the
    // owner's time zone. Its posts go out in the days before it.
    eventDay: text(),
    // When the owner stopped the idea; its posts still to go out were dropped.
    stoppedAt: moment(),
    createdAt: createdAt(),
  },
  (table) => [uniqueIndex("runs_one_per_number").on(table.brandId, table.runNumber)],
);

export const stepEvents = pgTable("step_events", {
  id: id(),
  brandId: text().notNull().references(() => brands.id),
  step: text({ enum: STEPS }).notNull(),
  detail: jsonb().$type<Record<string, string | number | boolean>>(),
  createdAt: createdAt(),
});

export const helpRequests = pgTable("help_requests", {
  id: id(),
  brandId: text().notNull().references(() => brands.id),
  note: text().notNull(),
  isCallRequested: boolean().notNull().default(false),
  // Set when someone at Gen8r has dealt with it.
  answeredAt: moment(),
  createdAt: createdAt(),
});

// Every call to an AI model, priced by the provider. The brand is empty for a
// call made before a brand existed or outside any brand's work.
export const aiCalls = pgTable("ai_calls", {
  id: id(),
  brandId: text().references(() => brands.id, { onDelete: "set null" }),
  task: text().notNull(),
  model: text().notNull(),
  promptTokens: integer().notNull(),
  completionTokens: integer().notNull(),
  costUsd: real(),
  createdAt: createdAt(),
});

// What a Gen8r admin changed while working inside a customer's brand.
export const adminActions = pgTable("admin_actions", {
  id: id(),
  accountId: text().notNull().references(() => accounts.id),
  brandId: text().notNull().references(() => brands.id, { onDelete: "cascade" }),
  action: text().notNull(),
  createdAt: createdAt(),
});

// The cookie holds a random token and this table holds only its hash. A
// session belongs to an account, or, before the brand is kept, to the one
// brand its browser started.
export const sessions = pgTable("sessions", {
  id: id(),
  accountId: text().references(() => accounts.id, { onDelete: "cascade" }),
  brandId: text().references(() => brands.id, { onDelete: "cascade" }),
  expiresAt: moment().notNull(),
  createdAt: createdAt(),
});

// An emailed link, stored as the hash of its token. A link with a brandId
// keeps that brand; one without signs an existing account in.
export const signInLinks = pgTable("sign_in_links", {
  id: id(),
  email: text().notNull(),
  brandId: text().references(() => brands.id, { onDelete: "cascade" }),
  returnTo: text(),
  requestedFrom: text().notNull(),
  expiresAt: moment().notNull(),
  usedAt: moment(),
  createdAt: createdAt(),
});
