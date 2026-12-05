import type { LookSpec, StoryboardFrame, UnderstoodItem } from "@/core/shapes";
import { TREATMENTS, type Treatment } from "@/core/vocabulary";
import type { BrandBrief, BusinessUnderstanding, Engine, PieceDraft } from "../port";
import { categoryByLabel, findCategory, type CategoryEntry } from "./catalogue";
import { getScenario } from "./scenario";

// Real job durations, in seconds, taken from the current platform and plan.
const SECONDS = {
  understand: 30,
  checkPhoto: 2,
  photoPost: 20,
  carousel: 35,
  reelStoryboard: 25,
  reelVideo: 600,
  publishSettles: 100,
} as const;

const REJECT_REASONS = ["Too blurry to use", "Mostly text, not a photo", "Too dark to show detail"];
const MIN_PHOTO_SIDE = 600;
const MIN_REEL_PHOTOS = 4;

function nameFromWebsite(websiteUrl: string): string {
  const host = websiteUrl.replace(/^https?:\/\//, "").replace(/^www\./, "").split(/[/?#]/)[0];
  const stem = host.split(".")[0] ?? host;
  return stem
    .split(/[-_]/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function understood(name: string, category: CategoryEntry, basis: Record<UnderstoodItem["key"], UnderstoodItem["basis"]>): UnderstoodItem[] {
  return [
    { key: "name", label: "Business name", value: name, basis: basis.name },
    { key: "category", label: "What you do", value: category.label, basis: basis.category },
    { key: "offers", label: "What you sell", value: category.offers, basis: basis.offers },
    { key: "place", label: "Where", value: "Sydney", basis: basis.place },
  ];
}

function understand(websiteUrl: string | null, oneLine: string | null): BusinessUnderstanding {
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
    font: treatment === "brand" ? "sans" : "serif",
    accentColor: treatment === "brand" ? brand.primaryColor : brand.accentColor,
  };
}

function withNextAction(caption: string, nextAction: string | null): string {
  return nextAction ? `${caption} ${nextAction} to find out more.` : caption;
}

function makeSet(brand: BrandBrief, photoIds: string[], weekNumber: number): PieceDraft[] {
  const category = categoryByLabel(brand.category);
  const looks = TREATMENTS.map((treatment) => lookFor(treatment, category, brand));
  const lead = (weekNumber - 1) % Math.max(photoIds.length, 1);

  const drafts: PieceDraft[] = [
    { kind: "photo_post", caption: withNextAction(category.captions[0], brand.nextAction), photoIndex: lead, looks, storyboard: null, videoTakesSeconds: null, takesSeconds: SECONDS.photoPost },
    { kind: "carousel", caption: withNextAction(category.captions[1], brand.nextAction), photoIndex: (lead + 1) % Math.max(photoIds.length, 1), looks: [looks[1], looks[0], looks[2]], storyboard: null, videoTakesSeconds: null, takesSeconds: SECONDS.carousel },
  ];

  if (photoIds.length >= MIN_REEL_PHOTOS) {
    const storyboard: StoryboardFrame[] = category.reelLines.map((line, index) => ({ photoId: photoIds[index % photoIds.length], line, seconds: 3 }));
    drafts.push({ kind: "reel", caption: withNextAction(category.captions[2], brand.nextAction), photoIndex: lead, looks: [], storyboard, videoTakesSeconds: SECONDS.reelVideo, takesSeconds: SECONDS.reelStoryboard });
  }
  return drafts;
}

export const mockEngine: Engine = {
  async understandBusiness({ websiteUrl, oneLine }) {
    const usableSite = getScenario().website === "none" ? null : websiteUrl;
    return { value: understand(usableSite, oneLine), takesSeconds: SECONDS.understand };
  },

  async checkPhoto({ width, height, position }) {
    if (Math.min(width, height) < MIN_PHOTO_SIDE) {
      return { value: { verdict: "rejected", rejectReason: "Too small to look sharp" }, takesSeconds: SECONDS.checkPhoto };
    }
    const rejectThisOne = getScenario().photos === "some_rejected" && position % 3 === 1;
    if (rejectThisOne) {
      return { value: { verdict: "rejected", rejectReason: REJECT_REASONS[position % REJECT_REASONS.length] }, takesSeconds: SECONDS.checkPhoto };
    }
    return { value: { verdict: "usable", rejectReason: null }, takesSeconds: SECONDS.checkPhoto };
  },

  async makeSet({ brand, photoIds, weekNumber }) {
    return makeSet(brand, photoIds, weekNumber);
  },

  async publish() {
    const willBeRejected = getScenario().publish === "rejected";
    return {
      settlesInSeconds: SECONDS.publishSettles,
      willBeRejected,
      rejectReason: willBeRejected ? "Instagram turned this post down" : null,
    };
  },
};
