import type { BusinessProfile } from "@/core/shapes";
import { askJson } from "../ai/openrouter";
import { findCategory } from "../mock/catalogue";
import type { BusinessUnderstanding, RefineInput, Timed } from "../port";
import { readSite, type SiteReading } from "../site/readSite";
import { answerSchema, toUnderstanding } from "./answer";
import { buildPrompt, buildRefinePrompt, SYSTEM } from "./prompt";
import { refineSchema, toRefinedProfile } from "./refine";

// Understanding a business for real: read the site, then one model call. It
// never throws: an unreadable site falls back to the owner's sentence, and a
// failed model call to a plain guess the customer is asked to fix.

// Make-or-break and once per business, so the strongest model leads.
const MODELS = ["anthropic/claude-sonnet-4-6", "openai/gpt-4o", "google/gemini-2.5-flash"] as const;
// Below this, a site says too little to work from.
const USABLE_CHARS = 300;

async function reading(websiteUrl: string | null): Promise<SiteReading | null> {
  if (!websiteUrl) return null;
  try {
    const found = await readSite(websiteUrl);
    const chars = found.pages.reduce((total, page) => total + page.text.length, 0);
    return chars >= USABLE_CHARS ? found : null;
  } catch (error) {
    console.warn(`[understand] could not read ${websiteUrl}: ${(error as Error).message}`);
    return null;
  }
}

function plainGuess(websiteUrl: string | null, oneLine: string | null): BusinessUnderstanding {
  const category = findCategory(`${websiteUrl ?? ""} ${oneLine ?? ""}`);
  const item = (key: "name" | "category" | "offers" | "place", label: string, value: string) => ({ key, label, value, basis: "assumed" as const });
  return {
    name: "Your business",
    category: category.label,
    source: websiteUrl ? "similar_businesses" : "one_line",
    understood: [item("name", "Business name", "Your business"), item("category", "What you do", category.label), item("offers", "What you sell", category.offers), item("place", "Where", "Sydney")],
    primaryColor: category.primaryColor,
    accentColor: category.accentColor,
    profile: null,
    suggested: { audience: null, nextAction: null, voice: null },
    followUps: [],
  };
}

export async function understandForReal(input: { websiteUrl: string | null; oneLine: string | null }): Promise<Timed<BusinessUnderstanding>> {
  const site = await reading(input.websiteUrl);
  const source = site ? "website" : input.oneLine ? "one_line" : "similar_businesses";
  try {
    const { value, usage } = await askJson(MODELS, { system: SYSTEM, user: buildPrompt(site, input.oneLine), maxTokens: 1800, temperature: 0.2 }, (raw) => answerSchema.parse(raw));
    console.log(`[understand] first read of ${input.websiteUrl ?? "a sentence"}: ${usage.model}, ${usage.promptTokens}+${usage.completionTokens} tokens, US$${usage.costUsd ?? "?"}`);
    return { value: toUnderstanding(value, site, input.oneLine, source), takesSeconds: 0 };
  } catch (error) {
    console.error(`[understand] no usable answer for ${input.websiteUrl ?? "a sentence"}`, error);
    return { value: plainGuess(input.websiteUrl, input.oneLine), takesSeconds: 0 };
  }
}

// The second pass reads the site again rather than storing its text, so a site
// updated since sign-up is read as it is now.
export async function refineForReal(input: RefineInput): Promise<BusinessProfile | null> {
  const site = await reading(input.websiteUrl);
  try {
    const { value, usage } = await askJson(MODELS, { system: SYSTEM, user: buildRefinePrompt(site, input), maxTokens: 1800, temperature: 0.3 }, (raw) => refineSchema.parse(raw));
    console.log(`[understand] refined ${input.websiteUrl ?? "a sentence"}: ${usage.model}, ${usage.promptTokens}+${usage.completionTokens} tokens, US$${usage.costUsd ?? "?"}`);
    return toRefinedProfile(value, site, input);
  } catch (error) {
    console.error(`[understand] could not refine ${input.websiteUrl ?? "a sentence"}; keeping the first read`, error);
    return null;
  }
}
