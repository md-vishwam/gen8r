import { AUDIENCES, INDUSTRIES, NEXT_ACTIONS, VOICES } from "@/core/vocabulary";
import type { SiteReading } from "../site/readSite";

// The one instruction that turns a website and a sentence into a business
// profile. Facts must be quoted from the material, so the check that follows
// can tell what was found from what was guessed.

export const SYSTEM = [
  "You are a senior marketing strategist onboarding a new small-business client in Australia.",
  "You read what the business gave you and write down what you understood, the way you would brief a designer and a copywriter.",
  "Use Australian English. Answer with one JSON object and nothing else.",
].join(" ");

const RULES = `Rules:
- "found" means the material says it. Then "evidence" must be words copied exactly from the material, 3 to 25 words, unchanged.
- "assumed" means you inferred it from the kind of business. Then "evidence" is "".
- Never invent facts: no years in business, awards, prices, numbers, locations or reviews the material does not state.
- "difference" is what genuinely sets them apart, only if the material shows it; otherwise null.
- "moments" are the occasions, seasons or cultural dates their customers plan around (for example Diwali, wedding season, school holidays). These may be assumed from what they offer.
- Keep each value short and plain, the way the owner would say it: no marketing fluff.
- For each choice, pick one of the listed options only when the material clearly points to it; otherwise null.`;

const SHAPE = `Return exactly this JSON shape:
{
  "name": { "value": "the name customers know them by", "basis": "found|assumed", "evidence": "" },
  "category": { "value": "what they do, 2 to 6 words", "industry": one of ${JSON.stringify(INDUSTRIES)} },
  "offers": { "value": "what they sell, as a short list", "basis": "found|assumed", "evidence": "" },
  "place": { "value": "suburb, city or area they serve", "basis": "found|assumed", "evidence": "" },
  "difference": { "value": "", "basis": "found|assumed", "evidence": "" } or null,
  "moments": { "value": "", "basis": "found|assumed", "evidence": "" } or null,
  "description": "two sentences a new copywriter would need",
  "audience": { "description": "who buys from them, one sentence", "choice": one of ${JSON.stringify(AUDIENCES)} or null },
  "nextAction": { "how": "how customers get in touch or buy, as the material says", "choice": one of ${JSON.stringify(NEXT_ACTIONS)} or null },
  "voice": { "description": "5 to 12 words on how they sound", "choice": one of ${JSON.stringify(VOICES)} or null, "wordsToUse": ["up to 5"], "wordsToAvoid": ["up to 5"] },
  "proof": [ { "fact": "a claim worth repeating in posts", "evidence": "exact words from the material" } ],
  "primaryColor": one of the site colours or null,
  "accentColor": one of the site colours or null
}`;

export function buildPrompt(reading: SiteReading | null, oneLine: string | null): string {
  const parts: string[] = [];
  if (oneLine) parts.push(`The owner describes the business as: "${oneLine}"`);
  if (reading) {
    parts.push(`Website: ${reading.url}`);
    if (reading.name) parts.push(`Name in the site's own markup: ${reading.name}`);
    const card = Object.entries(reading.business).filter(([, value]) => value);
    if (card.length > 0) parts.push(`Business details the site publishes:\n${card.map(([key, value]) => `- ${key}: ${value}`).join("\n")}`);
    if (reading.colours.length > 0) parts.push(`Site colours, most deliberate first: ${reading.colours.join(", ")}`);
    for (const page of reading.pages) parts.push(`--- Page ${page.url} (${page.title})\n${page.text}`);
  } else {
    parts.push("There is no readable website. Work from the owner's sentence, and mark everything not in it as assumed.");
  }
  return `${parts.join("\n\n")}\n\n${RULES}\n\n${SHAPE}`;
}
