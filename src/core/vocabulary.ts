// The closed lists every layer shares. A value is spelled once, here.

export const PIECE_KINDS = ["photo_post", "carousel", "reel", "story"] as const;
export type PieceKind = (typeof PIECE_KINDS)[number];

// What an idea makes: a whole set, or one kind of post on its own.
export const IDEA_MAKES = ["set", ...PIECE_KINDS] as const;
export type IdeaMake = (typeof IDEA_MAKES)[number];

export const PIECE_STATUSES = [
  "draft",
  "approved",
  "publishing",
  "published",
  "publish_failed",
  "rejected",
] as const;
export type PieceStatus = (typeof PIECE_STATUSES)[number];

export const TREATMENTS = ["editorial", "brand", "grounded", "statement"] as const;
export type Treatment = (typeof TREATMENTS)[number];

// The platforms the old platform reached: seven through Postproxy, and
// WhatsApp and Reddit through Zernio.
export const CHANNELS = ["instagram", "facebook", "linkedin", "tiktok", "youtube", "pinterest", "google_business", "whatsapp", "reddit"] as const;
export type Channel = (typeof CHANNELS)[number];

// The two letterings the renderer carries: Classic (serif) and Modern (sans).
export const LETTERINGS = ["serif", "sans"] as const;
export type Lettering = (typeof LETTERINGS)[number];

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

// The three quick choices on the Learn screen. The values are what is stored
// and shown, so the engine can pre-pick one and the screen still knows it.
export const AUDIENCES = ["Locals", "Visitors", "Other businesses", "Online shoppers"] as const;
export const NEXT_ACTIONS = ["Message us", "Book online", "Visit us", "Call us"] as const;
export const VOICES = ["Warm", "Playful", "Polished", "Plain-spoken"] as const;

// Broad industries, carried over from the old platform's brand analysis.
export const INDUSTRIES = [
  "travel", "yoga", "real-estate", "restaurant", "catering", "mortgage", "business-finance", "saas", "marketing", "beauty", "health", "fitness",
  "retail", "home-services", "professional-services", "automotive", "education", "events", "hospitality", "pet-services", "nonprofit", "recruitment", "general",
] as const;
export type Industry = (typeof INDUSTRIES)[number];

// What the Learn screen shows back, in this order. The last two appear only
// when the business says something specific enough to show.
export const UNDERSTOOD_KEYS = ["name", "category", "offers", "place", "difference", "moments"] as const;
export type UnderstoodKey = (typeof UNDERSTOOD_KEYS)[number];

export const UNDERSTANDING_SOURCES = ["website", "one_line", "similar_businesses"] as const;
export type UnderstandingSource = (typeof UNDERSTANDING_SOURCES)[number];

export const PHOTO_VERDICTS = ["usable", "rejected"] as const;
export type PhotoVerdict = (typeof PHOTO_VERDICTS)[number];

// Where a lot's pictures come from, in the order they are used: the owner's
// own photos, then AI images, then stock. Each is a package the owner turns on.
export const IMAGE_PACKAGES = ["own", "ai", "stock"] as const;
export type ImagePackage = (typeof IMAGE_PACKAGES)[number];

export const IMAGE_STYLES = ["photo", "illustration", "auto"] as const;
export type ImageStyle = (typeof IMAGE_STYLES)[number];

export const FOCUSES = ["launch", "event", "best_work", "stay_visible"] as const;
export type Focus = (typeof FOCUSES)[number];

// How often a new set of posts arrives on its own. The owner's setting.
export const CADENCES = ["few_a_week", "weekly", "fortnightly"] as const;
export type Cadence = (typeof CADENCES)[number];

// Funnel steps, in path order. The drop-off report reads this order.
export const STEPS = [
  "run_started",
  "brand_learned",
  "understanding_corrected",
  "follow_ups_answered",
  "photos_added",
  "photos_skipped",
  "first_set_shown",
  "look_picked",
  "piece_edited",
  "account_created",
  "channel_connected",
  "channel_disconnected",
  "piece_downloaded",
  "first_publish",
  "subscribed",
  "all_approved",
  "question_answered",
  "idea_given",
  "images_sourced",
  "idea_stopped",
  "set_made_on_schedule",
] as const;
export type Step = (typeof STEPS)[number];
