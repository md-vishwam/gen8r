import { z } from "zod";
import { hashtagsFrom, splitHashtags } from "@/core/hashtags";
import { letteringOf } from "@/core/lettering";
import { placementForRoom } from "@/core/lookSvg";
import { REEL_FRAME_SECONDS } from "@/core/storyboard";
import type { LookSpec, PhotoNotes, StoryboardFrame } from "@/core/shapes";
import type { PieceKind } from "@/core/vocabulary";
import { WRITERS } from "../ai/models";
import { askJson } from "../ai/openrouter";
import { mockEngine } from "../mock";
import type { BrandBrief, PhotoBrief, PieceDraft } from "../port";
import { buildPlanPrompt, SYSTEM } from "./prompt";

// The art director's plan for one set, checked and turned into drafts. Photo
// numbers that do not exist are replaced, words are cut to what the renderer
// fits, and any failure falls back to the stand-in set so a lot always lands.

const MIN_REEL_PHOTOS = 4;
const REEL_FRAMES = 4;
const MIN_REEL_FRAMES = 3;
const MOST_SLIDES = 4;
const FRAME_SECONDS = REEL_FRAME_SECONDS;
const LEAST_TAGS = 3;
const MOST_PLANNED_TAGS = 5;
// What the pretend countdown shows until a real render reports in.
const REEL_VIDEO_SECONDS = 60;

const text = (max: number) => z.string().trim().max(max * 2).catch("");
const message = z.object({ label: text(40), headline: text(60), emphasis: text(30), subline: text(70), punch: text(40), cta: text(70) });
const line = z.object({ photo: z.number().int().catch(0), line: text(70) });
const caption = z.string().trim().catch("");
const hashtags = z.array(z.string()).catch([]);
export const planSchema = z.object({
  photoPost: z.object({ photo: z.number().int().catch(1), message, caption, hashtags }),
  carousel: z.object({ cover: z.number().int().catch(2), message, slides: z.array(line).catch([]), caption, hashtags }),
  reel: z.object({ frames: z.array(line).catch([]), caption, hashtags }).nullable().catch(null),
});
type Plan = z.infer<typeof planSchema>;
type Message = z.infer<typeof message>;

// Cut so the renderer never gets more than it can fit: at the end of a
// clause when one ends late enough, otherwise at a word.
function fit(value: string, max: number): string {
  if (value.length <= max) return value;
  const cut = value.slice(0, max + 1);
  const clause = Math.max(cut.lastIndexOf(", "), cut.lastIndexOf(". "), cut.lastIndexOf(": "));
  if (clause > max / 2) return cut.slice(0, clause);
  return cut.slice(0, cut.lastIndexOf(" ") > 0 ? cut.lastIndexOf(" ") : max).replace(/[,;:\s-]+$/, "");
}

// Some models write a newline as the two characters backslash and n.
// The caption and its tags, with any tags the model left in the caption
// moved across.
function wordsFrom(piece: { caption: string; hashtags: string[] }): { caption: string; hashtags: string[] } {
  const split = splitHashtags(piece.caption.replace(/\\n/g, "\n").trim());
  return { caption: fit(split.caption, 600), hashtags: hashtagsFrom([...piece.hashtags, ...split.hashtags]).slice(0, MOST_PLANNED_TAGS) };
}

// A plan missing a caption, its slides or its reel is sent to the next model
// rather than shipped half-made.
function complete(plan: Plan, withReel: boolean): Plan {
  const missing = [
    !plan.photoPost.caption && "photo post caption",
    !plan.carousel.caption && "carousel caption",
    [plan.photoPost, plan.carousel, ...(withReel && plan.reel ? [plan.reel] : [])].some((piece) => wordsFrom(piece).hashtags.length < LEAST_TAGS) && "hashtags",
    plan.carousel.slides.filter((entry) => entry.line).length === 0 && "carousel slides",
    withReel && (!plan.reel || plan.reel.frames.filter((entry) => entry.line).length < MIN_REEL_FRAMES || !plan.reel.caption) && "reel",
  ].filter(Boolean);
  if (missing.length > 0) throw new Error(`plan is missing: ${missing.join(", ")}`);
  return plan;
}

// Words cut mid-thought read worse than shorter words, so an over-long
// headline gives way to the short punch line instead of being trimmed.
const HEADLINE_WORDS = 9;

function headlineFrom(said: Message, brand: BrandBrief): string {
  if (said.headline && said.headline.length <= 60 && said.headline.split(/\s+/).length <= HEADLINE_WORDS) return said.headline;
  return fit(said.punch, 40) || fit(said.headline, 60) || brand.name;
}

function looksFor(said: Message, brand: BrandBrief, notes: PhotoNotes | null): LookSpec[] {
  const headline = headlineFrom(said, brand);
  const emphasis = headline.toLowerCase().includes(said.emphasis.toLowerCase()) ? fit(said.emphasis, 30) : "";
  const label = fit(said.label.toUpperCase(), 40);
  const placement = placementForRoom(notes?.textRoom, "top");
  const brandFont = letteringOf(brand.lettering, brand.profile?.fonts.headline);
  const punch = fit(said.punch, 40) || headline;
  const base = { label, headline, emphasis, subline: fit(said.subline, 70), placement, accentColor: brand.accentColor };
  return [
    { ...base, treatment: "editorial", font: "serif" },
    { ...base, treatment: "brand", font: brandFont, accentColor: brand.primaryColor },
    { ...base, treatment: "grounded", font: brandFont, placement: "bottom", subline: fit(said.cta, 70) || base.subline },
    { ...base, treatment: "statement", font: "serif", label: fit(brand.name.toUpperCase(), 40), headline: punch, emphasis: punch.toLowerCase().includes(emphasis.toLowerCase()) ? emphasis : "", subline: "" },
  ];
}

// Photo numbers in the plan count from 1; anything off the list is replaced
// by a photo the set has not used yet.
function chooser(photos: PhotoBrief[]) {
  const used = new Set<number>();
  return (number: number, avoid: number[] = []): number => {
    const index = number - 1;
    const fresh = (candidate: number) => candidate >= 0 && candidate < photos.length && !avoid.includes(candidate);
    const pick = fresh(index) ? index : (photos.findIndex((_, candidate) => fresh(candidate) && !used.has(candidate)) ?? 0);
    const chosen = pick >= 0 ? pick : 0;
    used.add(chosen);
    return chosen;
  };
}

// A line is written for its photo, so a slide or frame whose photo is off the
// list, or repeats the cover, is dropped rather than moved to another photo.
function frames(lines: Plan["carousel"]["slides"], photos: PhotoBrief[], count: { min: number; max: number }, avoid: number[], seconds: number): StoryboardFrame[] {
  const kept = lines.filter((entry) => entry.line && entry.photo >= 1 && entry.photo <= photos.length && !avoid.includes(entry.photo - 1)).slice(0, count.max);
  const out = kept.map((entry) => ({ photoId: photos[entry.photo - 1].id, line: fit(entry.line, 60), seconds }));
  return out.length >= count.min ? out : [];
}

export function toDrafts(plan: Plan, brand: BrandBrief, photos: PhotoBrief[]): PieceDraft[] {
  const choose = chooser(photos);
  const post = choose(plan.photoPost.photo);
  const cover = choose(plan.carousel.cover, photos.length > 1 ? [post] : []);
  const drafts: PieceDraft[] = [
    { kind: "photo_post", ...wordsFrom(plan.photoPost), photoIndex: post, looks: looksFor(plan.photoPost.message, brand, photos[post].notes), storyboard: null, videoTakesSeconds: null, takesSeconds: 0 },
  ];
  const slides = frames(plan.carousel.slides, photos, { min: 1, max: MOST_SLIDES }, photos.length > 1 ? [cover] : [], 0);
  const carouselLooks = looksFor(plan.carousel.message, brand, photos[cover].notes);
  drafts.push({ kind: "carousel", ...wordsFrom(plan.carousel), photoIndex: cover, looks: [carouselLooks[1], carouselLooks[0], carouselLooks[2]], storyboard: slides.length > 0 ? slides : null, videoTakesSeconds: null, takesSeconds: 0 });
  if (plan.reel && photos.length >= MIN_REEL_PHOTOS) {
    const reel = frames(plan.reel.frames, photos, { min: MIN_REEL_FRAMES, max: REEL_FRAMES }, [], FRAME_SECONDS);
    if (reel.length > 0) drafts.push({ kind: "reel", ...wordsFrom(plan.reel), photoIndex: photos.findIndex((photo) => photo.id === reel[0].photoId), looks: [], storyboard: reel, videoTakesSeconds: REEL_VIDEO_SECONDS, takesSeconds: 0 });
  }
  return drafts;
}

async function direct(brand: BrandBrief, photos: PhotoBrief[], said: string[], thought: string | null, only: PieceKind | null = null): Promise<PieceDraft[] | null> {
  if (photos.length === 0) return null;
  try {
    const withReel = photos.length >= MIN_REEL_PHOTOS;
    const prompt = buildPlanPrompt(brand, photos, said, thought, withReel, only);
    const { value, usage } = await askJson(WRITERS, { task: thought ? "plan_idea" : "plan_set", system: SYSTEM, user: prompt, maxTokens: 6000, temperature: 0.7, effort: "low" }, (raw) => complete(planSchema.parse(raw), withReel));
    console.log(`[director] planned a set for ${brand.name}: ${usage.model}, ${usage.promptTokens}+${usage.completionTokens} tokens, US$${usage.costUsd ?? "?"}`);
    return toDrafts(value, brand, photos);
  } catch (error) {
    console.error(`[director] could not plan a set for ${brand.name}; using the stand-in`, error);
    return null;
  }
}

export async function directSet(input: { brand: BrandBrief; photos: PhotoBrief[]; runNumber: number; said: string[] }): Promise<PieceDraft[]> {
  return (await direct(input.brand, input.photos, input.said, null)) ?? mockEngine.makeSet(input);
}

export async function directThought(input: { brand: BrandBrief; thought: string; photos: PhotoBrief[]; said: string[]; only: PieceKind | null }): Promise<PieceDraft[]> {
  return (await direct(input.brand, input.photos, input.said, input.thought, input.only)) ?? mockEngine.makeFromThought(input);
}
