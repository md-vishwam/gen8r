import type { Treatment } from "./vocabulary";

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
  key: "name" | "category" | "offers" | "place";
  label: string;
  value: string;
  basis: "found" | "assumed";
};
