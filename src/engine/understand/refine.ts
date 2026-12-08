import { z } from "zod";
import type { BusinessProfile } from "@/core/shapes";
import { INDUSTRIES } from "@/core/vocabulary";
import type { RefineInput } from "../port";
import type { SiteReading } from "../site/readSite";
import { corpus, isQuoted } from "./answer";

// Checks the second pass and folds it into the stored profile. Brand-kit facts
// (logo, fonts, colours) came from the site on the first read and are kept.

const text = (max: number) => z.string().trim().max(max);
const list = (count: number, max: number) =>
  z
    .array(z.unknown())
    .catch([])
    .transform((items) => items.flatMap((item) => text(max).min(1).safeParse(item).data ?? []).slice(0, count));

export const refineSchema = z.object({
  industry: z.enum(INDUSTRIES).catch("general"),
  description: text(800).catch(""),
  audience: text(400).catch(""),
  voice: z.object({ description: text(200).catch(""), wordsToUse: list(6, 60), wordsToAvoid: list(6, 60) }),
  themes: list(5, 80),
  moments: list(8, 60),
  goals: list(3, 120),
  proof: z.array(z.object({ fact: text(200), evidence: text(400) })).max(8).catch([]),
  howToReach: text(300).catch(""),
});
export type Refined = z.infer<typeof refineSchema>;

export function toRefinedProfile(refined: Refined, reading: SiteReading | null, input: RefineInput): BusinessProfile {
  // Proof is what the business claims in public, so only the site counts.
  const material = corpus(reading, input.oneLine);
  const before = input.profile;
  return {
    stage: "refined",
    industry: refined.industry,
    description: refined.description || before?.description || "",
    audience: refined.audience || before?.audience || "",
    voice: refined.voice.description || before?.voice || "",
    wordsToUse: refined.voice.wordsToUse,
    wordsToAvoid: refined.voice.wordsToAvoid,
    proof: refined.proof.filter((item) => isQuoted(item.evidence, material)),
    howToReach: refined.howToReach || before?.howToReach || "",
    themes: refined.themes,
    moments: refined.moments.length > 0 ? refined.moments : (before?.moments ?? []),
    // Without a typed answer there is nothing the owner said they want.
    goals: input.followUps.some((item) => item.answer) ? refined.goals : [],
    logoUrl: before?.logoUrl ?? reading?.logoUrl ?? null,
    fonts: before?.fonts ?? reading?.fonts ?? { headline: null, body: null },
    colours: before?.colours ?? reading?.colours ?? [],
    socials: before?.socials ?? reading?.socials ?? {},
    pagesRead: reading?.pages.map((page) => page.url) ?? before?.pagesRead ?? [],
  };
}
