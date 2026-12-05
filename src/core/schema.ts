import { boolean, integer, jsonb, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import {
  CHANNELS,
  DELIVERY_STATUSES,
  MONTHLY_FOCUSES,
  PHOTO_VERDICTS,
  PIECE_KINDS,
  PIECE_STATUSES,
  PLANS,
  REVIEW_MODES,
  STEPS,
  TREATMENTS,
  UNDERSTANDING_SOURCES,
} from "./vocabulary";
import type { LookSpec, StoryboardFrame, UnderstoodItem } from "./shapes";

// Field names are written once, here, in camelCase. The database column is the
// snake_case form (drizzle `casing`), and the API and forms reuse the same key.

const id = () => text().primaryKey();
const moment = () => timestamp({ withTimezone: true });
const createdAt = () => moment().notNull().defaultNow();
const updatedAt = () => moment().notNull().defaultNow();

export const brands = pgTable("brands", {
  id: id(),
  name: text().notNull(),
  category: text().notNull(),
  websiteUrl: text(),
  oneLine: text(),
  understandingSource: text({ enum: UNDERSTANDING_SOURCES }).notNull(),
  understood: jsonb().$type<UnderstoodItem[]>().notNull(),
  audience: text(),
  nextAction: text(),
  voice: text(),
  primaryColor: text().notNull(),
  accentColor: text().notNull(),
  learnedAt: moment().notNull(),
  isUnderstandingConfirmed: boolean().notNull().default(false),
  accountEmail: text(),
  plan: text({ enum: PLANS }).notNull().default("free"),
  reviewMode: text({ enum: REVIEW_MODES }).notNull().default("each_post"),
  monthlyFocus: text({ enum: MONTHLY_FOCUSES }),
  monthlyFocusNote: text(),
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
  createdAt: createdAt(),
});

export const pieces = pgTable("pieces", {
  id: id(),
  brandId: text().notNull().references(() => brands.id),
  kind: text({ enum: PIECE_KINDS }).notNull(),
  status: text({ enum: PIECE_STATUSES }).notNull().default("draft"),
  weekNumber: integer().notNull().default(1),
  caption: text().notNull(),
  photoId: text().references(() => photos.id),
  storyboard: jsonb().$type<StoryboardFrame[]>(),
  readyAt: moment().notNull(),
  videoReadyAt: moment(),
  hasGen8rMark: boolean().notNull().default(true),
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
  createdAt: createdAt(),
});

export const deliveries = pgTable("deliveries", {
  id: id(),
  brandId: text().notNull().references(() => brands.id),
  pieceId: text().notNull().references(() => pieces.id),
  channel: text({ enum: CHANNELS }).notNull(),
  status: text({ enum: DELIVERY_STATUSES }).notNull(),
  rejectReason: text(),
  settlesAt: moment(),
  isRejectionPending: boolean().notNull().default(false),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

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
  createdAt: createdAt(),
});
