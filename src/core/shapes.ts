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

// What the art director sees in a photo, kept so every later set can use it.
export type PhotoNotes = {
  description: string;
  subject: string;
  textRoom: "top" | "bottom" | "both" | "none";
  mood: string;
  tags: string[];
  people: boolean;
};

export type StoryboardFrame = {
  photoId: string;
  line: string;
  seconds: number;
};

// "found" was read from the owner's site or sentence, "assumed" is our guess,
// and "given" is the owner's own correction. The screen labels each one.
export type UnderstoodItem = {
  key: UnderstoodKey;
  label: string;
  value: string;
  basis: "found" | "assumed" | "given";
};

// A null answer means the owner skipped the question or has not seen it yet.
export type FollowUp = { id: string; question: string; multi: boolean; options: string[]; answer: string | null };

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
