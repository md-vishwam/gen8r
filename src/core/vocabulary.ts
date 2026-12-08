// The closed lists every layer shares. A value is spelled once, here.

export const PIECE_KINDS = ["photo_post", "carousel", "reel"] as const;
export type PieceKind = (typeof PIECE_KINDS)[number];

export const PIECE_STATUSES = [
  "draft",
  "approved",
  "publishing",
  "published",
  "publish_failed",
] as const;
export type PieceStatus = (typeof PIECE_STATUSES)[number];

export const TREATMENTS = ["editorial", "brand", "grounded", "statement"] as const;
export type Treatment = (typeof TREATMENTS)[number];

export const CHANNELS = ["instagram", "facebook"] as const;
export type Channel = (typeof CHANNELS)[number];

export const DELIVERY_STATUSES = ["accepted", "confirmed", "rejected", "downloaded"] as const;
export type DeliveryStatus = (typeof DELIVERY_STATUSES)[number];

// Where a reel's video is made: on this machine, or on a Cloud Run job.
export const RENDER_RUNNERS = ["local", "cloud_run"] as const;
export type RenderRunner = (typeof RENDER_RUNNERS)[number];

export const RENDER_STATES = ["rendering", "done", "failed"] as const;
export type RenderState = (typeof RENDER_STATES)[number];

export const PLANS = ["free", "paid"] as const;
export type Plan = (typeof PLANS)[number];

export const REVIEW_MODES = ["each_post", "all_at_once"] as const;
export type ReviewMode = (typeof REVIEW_MODES)[number];

export const UNDERSTANDING_SOURCES = ["website", "one_line", "similar_businesses"] as const;
export type UnderstandingSource = (typeof UNDERSTANDING_SOURCES)[number];

export const PHOTO_VERDICTS = ["usable", "rejected"] as const;
export type PhotoVerdict = (typeof PHOTO_VERDICTS)[number];

export const FOCUSES = ["launch", "event", "best_work", "stay_visible"] as const;
export type Focus = (typeof FOCUSES)[number];

// Funnel steps, in path order. The drop-off report reads this order.
export const STEPS = [
  "run_started",
  "brand_learned",
  "photos_added",
  "photos_skipped",
  "first_set_shown",
  "look_picked",
  "piece_edited",
  "account_created",
  "channel_connected",
  "piece_downloaded",
  "first_publish",
  "subscribed",
  "all_approved",
  "question_answered",
  "idea_given",
] as const;
export type Step = (typeof STEPS)[number];
