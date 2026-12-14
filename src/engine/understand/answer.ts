import { z } from "zod";
import type { BusinessProfile, UnderstoodItem } from "@/core/shapes";
import { AUDIENCES, INDUSTRIES, NEXT_ACTIONS, type UnderstoodKey, VOICES } from "@/core/vocabulary";
import { findCategory } from "../mock/catalogue";
import type { BusinessUnderstanding } from "../port";
import type { SiteReading } from "../site/readSite";

// Checks the model's answer and turns it into what the product stores. A claim
// marked "found" keeps that mark only if its quote really is in the material;
// anything else becomes a guess the customer is asked to check.

const text = (max: number) => z.string().trim().max(max);
const claim = z.object({ value: text(300), basis: z.enum(["found", "assumed"]), evidence: text(400).default("") });
const question = z.object({ question: text(120).min(5), multi: z.boolean().catch(false), options: z.array(text(60).min(1)).min(2).max(4) });
const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable().catch(null);

export const answerSchema = z.object({
  name: claim,
  category: z.object({ value: text(80), industry: z.enum(INDUSTRIES).catch("general") }),
  offers: claim,
  customers: claim.nullable().catch(null),
  place: claim,
  difference: claim.nullable().catch(null),
  moments: claim.nullable().catch(null),
  description: text(600).catch(""),
  audience: z.object({ description: text(300).catch(""), choice: z.enum(AUDIENCES).nullable().catch(null) }),
  nextAction: z.object({ how: text(300).catch(""), choice: z.enum(NEXT_ACTIONS).nullable().catch(null) }),
  voice: z.object({
    description: text(200).catch(""),
    choice: z.enum(VOICES).nullable().catch(null),
    wordsToUse: z.array(text(60)).max(8).catch([]),
    wordsToAvoid: z.array(text(60)).max(8).catch([]),
  }),
  proof: z.array(z.object({ fact: text(200), evidence: text(400) })).max(8).catch([]),
  // One malformed question is dropped on its own, not with the others.
  questions: z
    .array(z.unknown())
    .catch([])
    .transform((list) => list.flatMap((item) => question.safeParse(item).data ?? []).slice(0, 3)),
  primaryColor: hex,
  accentColor: hex,
});
export type Answer = z.infer<typeof answerSchema>;

const LEADING_COLOURS = 3;

const LABELS: Record<UnderstoodKey, string> = {
  name: "Business name",
  category: "What you do",
  offers: "What you sell",
  customers: "Your customers",
  place: "Where",
  difference: "What sets you apart",
  moments: "Moments that matter to your customers",
};

// Lower case, plain letters and digits, single spaces: punctuation and curly
// quotes differ between a page and a model's copy of it, words do not.
export function plain(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

// Shown as a line on its own, so it starts like a sentence.
function sentenceCase(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function corpus(reading: SiteReading | null, oneLine: string | null): string {
  const parts = [oneLine ?? "", reading?.name ?? "", ...Object.values(reading?.business ?? {}).map((value) => value ?? ""), ...(reading?.pages ?? []).map((page) => `${page.title}\n${page.text}`)];
  return ` ${plain(parts.join(" \n "))} `;
}

export function isQuoted(evidence: string, source: string): boolean {
  const words = plain(evidence);
  return words.split(" ").length >= 2 && source.includes(` ${words} `);
}

export function toUnderstanding(answer: Answer, reading: SiteReading | null, oneLine: string | null, source: BusinessUnderstanding["source"]): BusinessUnderstanding {
  const material = corpus(reading, oneLine);
  const verified = (key: UnderstoodKey, item: z.infer<typeof claim>): UnderstoodItem => {
    const found = item.basis === "found" && (isQuoted(item.evidence, material) || (key === "name" && material.includes(` ${plain(item.value)} `)));
    return { key, label: LABELS[key], value: key === "name" ? item.value : sentenceCase(item.value), basis: found ? "found" : "assumed" };
  };
  const understood: UnderstoodItem[] = [
    verified("name", answer.name),
    { key: "category", label: LABELS.category, value: sentenceCase(answer.category.value), basis: source === "website" ? "found" : "assumed" },
    verified("offers", answer.offers),
    ...(answer.customers?.value ? [verified("customers", answer.customers)] : []),
    verified("place", answer.place),
    ...(answer.difference?.value ? [verified("difference", answer.difference)] : []),
    ...(answer.moments?.value ? [verified("moments", answer.moments)] : []),
  ];

  // Colours come from the site's leading few or from the category, never from
  // the model's head: further down the list are widget and plugin colours.
  const siteColours = (reading?.colours ?? []).slice(0, LEADING_COLOURS).map((colour) => colour.toUpperCase());
  const fallback = findCategory(`${answer.category.value} ${answer.category.industry}`);
  const onSite = (colour: string | null) => (colour && siteColours.includes(colour.toUpperCase()) ? colour.toUpperCase() : null);
  const primaryColor = onSite(answer.primaryColor) ?? siteColours[0] ?? fallback.primaryColor;
  const accentPick = onSite(answer.accentColor);
  const accentColor = (accentPick !== primaryColor ? accentPick : null) ?? siteColours.find((colour) => colour !== primaryColor) ?? fallback.accentColor;

  const profile: BusinessProfile = {
    stage: "first_read",
    industry: answer.category.industry,
    description: answer.description,
    audience: answer.audience.description,
    voice: answer.voice.description,
    wordsToUse: answer.voice.wordsToUse,
    wordsToAvoid: answer.voice.wordsToAvoid,
    proof: answer.proof.filter((item) => isQuoted(item.evidence, material)),
    howToReach: answer.nextAction.how,
    themes: [],
    goals: [],
    moments: answer.moments?.value ? answer.moments.value.split(/,\s*/).filter(Boolean) : [],
    logoUrl: reading?.logoUrl ?? null,
    fonts: reading?.fonts ?? { headline: null, body: null },
    colours: reading?.colours ?? [],
    socials: reading?.socials ?? {},
    pagesRead: reading?.pages.map((page) => page.url) ?? [],
  };

  return {
    name: answer.name.value || reading?.name || "Your business",
    category: answer.category.value,
    source,
    understood,
    primaryColor,
    accentColor,
    profile,
    suggested: { audience: answer.audience.choice, nextAction: answer.nextAction.choice, voice: answer.voice.choice },
    followUps: answer.questions.map((item, index) => ({ id: `q${index + 1}`, question: item.question, multi: item.multi, options: item.options, answer: null })),
  };
}
