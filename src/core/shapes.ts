import type { Industry, Treatment, UnderstoodKey } from "./vocabulary";

// What the art director proposes and the renderer draws. The renderer treats
// every field as a request and enforces fit, so a bad spec cannot ship a
// broken image.
export type LookSpec = {
  treatment: Treatment;
  label: string;
  headline: string;
  emphasis: string;
  subline: string;
  placement: "top" | "bottom";
  font: "serif" | "sans";
  accentColor: string;
};

export type StoryboardFrame = {
  photoId: string;
  line: string;
  seconds: number;
};

// "found" came from the customer's own site or sentence. "assumed" came from
// similar businesses, and the screen says so.
export type UnderstoodItem = {
  key: UnderstoodKey;
  label: string;
  value: string;
  basis: "found" | "assumed";
};

// A null answer means the owner skipped the question or has not seen it yet.
export type FollowUp = { id: string; question: string; options: string[]; answer: string | null };

// Everything learned about a business beyond what the Learn screen shows. A
// refined profile also has the owner's corrections and answers.
export type BusinessProfile = {
  stage: "first_read" | "refined";
  industry: Industry;
  description: string;
  audience: string;
  voice: string;
  wordsToUse: string[];
  wordsToAvoid: string[];
  proof: { fact: string; evidence: string }[];
  howToReach: string;
  themes: string[];
  moments: string[];
  // What the owner wants more of, in their words. Steers what gets made.
  goals: string[];
  logoUrl: string | null;
  fonts: { headline: string | null; body: string | null };
  colours: string[];
  socials: Record<string, string>;
  pagesRead: string[];
};
