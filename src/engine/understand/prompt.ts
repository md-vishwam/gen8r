import { AUDIENCES, INDUSTRIES, NEXT_ACTIONS, VOICES } from "@/core/vocabulary";
import type { RefineInput } from "../port";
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
- "customers" is who the customers are as people, the people who would appear in their photos: community or background, life stage, who comes together (for example "Indian-Australian families and couples in their 50s"). Say it only as the material shows it or as a fair guess from what they sell and to whom; the owner checks it.
- "moments" are dates on the calendar that bring their customers in: festivals, seasons, holidays (for example Diwali, wedding season, school holidays). Not the kinds of job they do; those belong in "offers". These may be assumed from what they offer.
- Keep each value short and plain, the way the owner would say it: no marketing fluff.
- For each choice, pick one of the listed options only when the material clearly points to it; otherwise null.
- "questions": up to 3 things only the owner can tell you, where the material is silent AND the answer would change what their posts say or show. Good: what they are booked for most, how far they travel, their busiest season, what they never do. Never ask what the material already answers, and never ask who they sell to in general or who their customers are, what customers should do next, or how they want to sound (the owner is asked those separately). Fewer good questions beat three weak ones; [] is fine.
- Each question is under 12 words, in plain words to the owner ("you"), with 2 to 4 likely answers of at most 6 words each, written for this business.
- "multi" is true when several answers can be true at once (which events they do most, who books them) and false when the question asks for one thing (how far they travel, their single busiest season).`;

const SHAPE = `Return exactly this JSON shape:
{
  "name": { "value": "the name customers know them by", "basis": "found|assumed", "evidence": "" },
  "category": { "value": "what they do, 2 to 6 words", "industry": one of ${JSON.stringify(INDUSTRIES)} },
  "offers": { "value": "the 3 to 6 main things they sell, most important first, comma separated", "basis": "found|assumed", "evidence": "" },
  "customers": { "value": "who the customers are as people, 4 to 15 words", "basis": "found|assumed", "evidence": "" } or null,
  "place": { "value": "suburb, city or area they serve", "basis": "found|assumed", "evidence": "" },
  "difference": { "value": "", "basis": "found|assumed", "evidence": "" } or null,
  "moments": { "value": "", "basis": "found|assumed", "evidence": "" } or null,
  "description": "two sentences a new copywriter would need",
  "audience": { "description": "who buys from them, one sentence", "choice": one of ${JSON.stringify(AUDIENCES)} or null },
  "nextAction": { "how": "how customers get in touch or buy, as the material says", "choice": one of ${JSON.stringify(NEXT_ACTIONS)} or null },
  "voice": { "description": "5 to 12 words on how they sound", "choice": one of ${JSON.stringify(VOICES)} or null, "wordsToUse": ["up to 5"], "wordsToAvoid": ["up to 5"] },
  "proof": [ { "fact": "a claim worth repeating in posts", "evidence": "exact words from the material" } ],
  "questions": [ { "question": "", "multi": true|false, "options": ["", ""] } ],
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
    if (reading.colours.length > 0) parts.push(`Site colours, most deliberate first: ${reading.colours.slice(0, 3).join(", ")}`);
    for (const page of reading.pages) parts.push(`--- Page ${page.url} (${page.title})\n${page.text}`);
  } else {
    parts.push("There is no readable website. Work from the owner's sentence, and mark everything not in it as assumed.");
  }
  return `${parts.join("\n\n")}\n\n${RULES}\n\n${SHAPE}`;
}

const REFINE_SHAPE = `Return exactly this JSON shape:
{
  "industry": one of ${JSON.stringify(INDUSTRIES)},
  "description": "two or three sentences a new copywriter would need",
  "audience": "who buys from them and why, one or two sentences",
  "voice": { "description": "5 to 12 words on how they sound", "wordsToUse": ["up to 6"], "wordsToAvoid": ["up to 6"] },
  "themes": ["3 to 5 things their posts should rotate through, each 2 to 6 words"],
  "moments": ["up to 8 festivals, seasons or holidays that bring their customers in; not kinds of job"],
  "goals": ["only something the owner explicitly said they want more of or want to grow; usually []"],
  "proof": [ { "fact": "a claim a customer would find convincing", "evidence": "exact words from the website" } ],
  "howToReach": "how customers get in touch or buy"
}`;

// The second pass. The owner has now checked the first read and answered the
// open questions, so their word overrides the site wherever the two differ.
export function buildRefinePrompt(reading: SiteReading | null, input: RefineInput): string {
  const checked = input.understood.map((item) => `- ${item.label}: ${item.value}${item.basis === "found" ? "" : " (our guess, not corrected)"}`);
  const answered = input.followUps.filter((item) => item.answer).map((item) => `- ${item.question} ${item.answer}`);
  const choices = [
    input.choices.audience && `- Sells mostly to: ${input.choices.audience}`,
    input.choices.nextAction && `- After seeing a post, customers should: ${input.choices.nextAction}`,
    input.choices.voice && `- Wants to sound: ${input.choices.voice}`,
  ].filter(Boolean);
  const parts = ["You read this business once and the owner has checked what you wrote. Now write the final brief.", `What the owner has checked:\n${checked.join("\n")}`];
  if (answered.length > 0) parts.push(`The owner's own answers:\n${answered.join("\n")}`);
  if (choices.length > 0) parts.push(`The owner's quick choices:\n${choices.join("\n")}`);
  if (input.oneLine) parts.push(`The owner describes the business as: "${input.oneLine}"`);
  if (reading) for (const page of reading.pages) parts.push(`--- Page ${page.url} (${page.title})\n${page.text}`);
  const rules = `Rules:
- The owner's corrections and answers override the website wherever they differ.
- Never invent facts: no years, awards, prices, numbers, locations or reviews the material and answers do not state.
- Proof is what the business publicly claims, so its evidence must be copied exactly from the website. The owner's answers shape everything else; they are not proof.
- A goal is a wish for change, stated in "The owner's own answers": "Weddings, though I'd like more corporate events" gives the goal "more corporate events". A plain answer such as "Families with kids" describes today and is not a goal. Never take goals from the quick choices or the website. Let goals steer the themes.
- Themes are what this business would genuinely post about, not generic marketing advice.`;
  return `${parts.join("\n\n")}\n\n${rules}\n\n${REFINE_SHAPE}`;
}
