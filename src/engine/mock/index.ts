import type { LookSpec, StoryboardFrame, UnderstoodItem } from "@/core/shapes";
import { TREATMENTS, type Treatment } from "@/core/vocabulary";
import { spent } from "../ai/meter";
import type { BrandBrief, BusinessUnderstanding, Engine, PieceDraft } from "../port";
import { categoryByLabel, findCategory, type CategoryEntry } from "./catalogue";
import { standInImage, standInStock, standInPlan } from "./imagery";
import { getScenario } from "./scenario";
import { shapeThought } from "./thought";

// Real job durations, in seconds, taken from the current platform and plan.
const SECONDS = {
  understand: 30,
  checkPhoto: 2,
  photoPost: 20,
  carousel: 35,
  reelStoryboard: 25,
  reelVideo: 600,
} as const;

const REJECT_REASONS = ["Too blurry to use", "Mostly text, not a photo", "Too dark to show detail"];
const MIN_PHOTO_SIDE = 600;
const MIN_REEL_PHOTOS = 4;
const MIN_CAROUSEL_PHOTOS = 2;
const MOST_MIDDLE_SLIDES = 3;
const LABEL_ROOM = 40;

function nameFromWebsite(websiteUrl: string): string {
  const host = websiteUrl.replace(/^https?:\/\//, "").replace(/^www\./, "").split(/[/?#]/)[0];
  const stem = host.split(".")[0] ?? host;
  return stem
    .split(/[-_]/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function understood(name: string, category: CategoryEntry, basis: Record<"name" | "category" | "offers" | "place", UnderstoodItem["basis"]>): UnderstoodItem[] {
  return [
    { key: "name", label: "Business name", value: name, basis: basis.name },
    { key: "category", label: "What you do", value: category.label, basis: basis.category },
    { key: "offers", label: "What you sell", value: category.offers, basis: basis.offers },
    { key: "customers", label: "Your customers", value: "Families and couples across Sydney", basis: "assumed" },
    { key: "place", label: "Where", value: "Sydney", basis: basis.place },
  ];
}

function understand(websiteUrl: string | null, oneLine: string | null): Omit<BusinessUnderstanding, "profile" | "suggested" | "followUps"> {
  const scenario = getScenario();
  const hint = `${websiteUrl ?? ""} ${oneLine ?? ""}`;
  const category = findCategory(hint);
  const colors = { primaryColor: category.primaryColor, accentColor: category.accentColor };

  if (websiteUrl && scenario.website === "readable") {
    const basis = { name: "found", category: "found", offers: "found", place: "found" } as const;
    return { name: nameFromWebsite(websiteUrl), category: category.label, source: "website", understood: understood(nameFromWebsite(websiteUrl), category, basis), ...colors };
  }
  if (websiteUrl && scenario.website === "chaotic") {
    const basis = { name: "found", category: "assumed", offers: "assumed", place: "assumed" } as const;
    return { name: nameFromWebsite(websiteUrl), category: category.label, source: "similar_businesses", understood: understood(nameFromWebsite(websiteUrl), category, basis), ...colors };
  }
  const basis = { name: "assumed", category: "found", offers: "assumed", place: "assumed" } as const;
  return { name: "Your business", category: category.label, source: "one_line", understood: understood("Your business", category, basis), ...colors };
}

function lookFor(treatment: Treatment, category: CategoryEntry, brand: BrandBrief): LookSpec {
  const words = category.words[treatment];
  return {
    treatment,
    label: words.label.replace("{NAME}", brand.name.toUpperCase()),
    headline: words.headline,
    emphasis: words.emphasis,
    subline: words.subline,
    placement: treatment === "grounded" ? "bottom" : "top",
    font: treatment === "brand" ? (brand.lettering ?? "sans") : "serif",
    accentColor: treatment === "brand" ? brand.primaryColor : brand.accentColor,
  };
}

// Stand-in tags, made from the words the category is recognised by.
function standInTags(category: CategoryEntry): string[] {
  return category.keywords.slice(0, 4).map((word) => word.charAt(0).toUpperCase() + word.slice(1));
}

function withNextAction(caption: string, nextAction: string | null): string {
  return nextAction ? `${caption} ${nextAction} to find out more.` : caption;
}

function makeSet(brand: BrandBrief, photoIds: string[], runNumber: number): PieceDraft[] {
  const category = categoryByLabel(brand.category);
  const looks = TREATMENTS.map((treatment) => lookFor(treatment, category, brand));
  const lead = (runNumber - 1) % Math.max(photoIds.length, 1);

  const drafts: PieceDraft[] = [
    { kind: "photo_post", hashtags: standInTags(category), caption: withNextAction(category.captions[0], brand.nextAction), photoIndex: lead, looks, storyboard: null, videoTakesSeconds: null, takesSeconds: SECONDS.photoPost },
    { kind: "carousel", hashtags: standInTags(category), caption: withNextAction(category.captions[1], brand.nextAction), photoIndex: (lead + 1) % Math.max(photoIds.length, 1), looks: [looks[1], looks[0], looks[2]], storyboard: null, videoTakesSeconds: null, takesSeconds: SECONDS.carousel },
  ];

  if (photoIds.length >= MIN_REEL_PHOTOS) {
    const storyboard: StoryboardFrame[] = category.reelLines.map((line, index) => ({ photoId: photoIds[index % photoIds.length], line, seconds: 3 }));
    drafts.push({ kind: "reel", hashtags: standInTags(category), caption: withNextAction(category.captions[2], brand.nextAction), photoIndex: lead, looks: [], storyboard, videoTakesSeconds: SECONDS.reelVideo, takesSeconds: SECONDS.reelStoryboard });
  }
  return drafts;
}

// The same kinds of post as a first set, carrying the customer's own words on
// the photos they picked. The first photo leads.
function makeFromThought(brand: BrandBrief, thought: string, photoIds: string[]): PieceDraft[] {
  const category = categoryByLabel(brand.category);
  const shaped = shapeThought(thought);
  const book = brand.nextAction ? `${brand.nextAction} to book` : "Get in touch to book";
  const looks = TREATMENTS.map((treatment): LookSpec => {
    const base = lookFor(treatment, category, brand);
    const words = { ...base, headline: shaped.headline, emphasis: shaped.emphasis };
    if (treatment === "statement") return { ...words, subline: "", label: shaped.headline.length <= LABEL_ROOM ? shaped.headline.toUpperCase() : brand.name.toUpperCase() };
    return { ...words, subline: treatment === "grounded" ? book : shaped.rest || base.subline };
  });

  const drafts: PieceDraft[] = [
    { kind: "photo_post", hashtags: standInTags(category), caption: withNextAction(shaped.said, brand.nextAction), photoIndex: 0, looks, storyboard: null, videoTakesSeconds: null, takesSeconds: SECONDS.photoPost },
  ];

  if (photoIds.length >= MIN_CAROUSEL_PHOTOS) {
    const spare = brand.offers.split(",").map((part) => part.trim()).filter(Boolean);
    const lines = [...shaped.lines, ...spare, category.label];
    const storyboard: StoryboardFrame[] = photoIds
      .filter((_, index) => index !== 1)
      .slice(0, MOST_MIDDLE_SLIDES)
      .map((photoId, index) => ({ photoId, line: lines[index] ?? category.label, seconds: 0 }));
    drafts.push({ kind: "carousel", hashtags: standInTags(category), caption: withNextAction(`${shaped.said} Swipe to see more.`, brand.nextAction), photoIndex: 1, looks: [looks[1], looks[0], looks[2]], storyboard, videoTakesSeconds: null, takesSeconds: SECONDS.carousel });
  }

  if (photoIds.length >= MIN_REEL_PHOTOS) {
    const lines = [shaped.headline, ...category.reelLines.slice(1)];
    const storyboard: StoryboardFrame[] = lines.map((line, index) => ({ photoId: photoIds[index % photoIds.length], line, seconds: 3 }));
    drafts.push({ kind: "reel", hashtags: standInTags(category), caption: withNextAction(`${shaped.said} Here is a quick look.`, brand.nextAction), photoIndex: 0, looks: [], storyboard, videoTakesSeconds: SECONDS.reelVideo, takesSeconds: SECONDS.reelStoryboard });
  }
  return drafts;
}

// Stand-ins for the questions a real read asks, so the step can be tried.
const FOLLOW_UPS = [
  { id: "q1", question: "Which jobs keep you busiest?", multi: true, options: ["Weddings", "Birthdays", "Corporate events"], answer: null },
  { id: "q2", question: "How far will you travel for a job?", multi: false, options: ["Just my area", "Across the city", "Anywhere in the state"], answer: null },
];

// The stand-in reports its work as free calls, so the cost record and its
// brand attribution can be seen working without a model key.
function standInCall(task: string): void {
  spent({ task, model: "stand-in", promptTokens: 0, completionTokens: 0, costUsd: 0 });
}

export const mockEngine: Engine = {
  async understandBusiness({ websiteUrl, oneLine }) {
    standInCall("read_business");
    const usableSite = getScenario().website === "none" ? null : websiteUrl;
    const suggested = { audience: null, nextAction: null, voice: null };
    return { value: { ...understand(usableSite, oneLine), profile: null, suggested, followUps: FOLLOW_UPS }, takesSeconds: SECONDS.understand };
  },

  async refineBusiness() {
    return null;
  },

  async readLook() {
    return null;
  },

  async checkPhoto({ width, height, position }) {
    standInCall("check_photo");
    if (Math.min(width, height) < MIN_PHOTO_SIDE) {
      return { value: { verdict: "rejected", rejectReason: "Too small to look sharp", notes: null }, takesSeconds: SECONDS.checkPhoto };
    }
    const rejectThisOne = getScenario().photos === "some_rejected" && position % 3 === 1;
    if (rejectThisOne) {
      return { value: { verdict: "rejected", rejectReason: REJECT_REASONS[position % REJECT_REASONS.length], notes: null }, takesSeconds: SECONDS.checkPhoto };
    }
    return { value: { verdict: "usable", rejectReason: null, notes: null }, takesSeconds: SECONDS.checkPhoto };
  },

  async makeSet({ brand, photos, runNumber }) {
    standInCall("plan_set");
    return makeSet(brand, photos.map((photo) => photo.id), runNumber);
  },

  async makeFromThought({ brand, thought, photos }) {
    return makeFromThought(brand, thought, photos.map((photo) => photo.id));
  },

  async pictureIdea({ brand, thought, count, own }) {
    return standInPlan(brand, thought, count, own);
  },

  async makeImage({ prompt }) {
    return standInImage(prompt);
  },

  async findStock({ query, count }) {
    return standInStock(query, count);
  },
};
