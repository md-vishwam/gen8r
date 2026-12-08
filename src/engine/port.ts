import type { BusinessProfile, LookSpec, StoryboardFrame, UnderstoodItem } from "@/core/shapes";
import type { AUDIENCES, NEXT_ACTIONS, PhotoVerdict, PieceKind, UnderstandingSource, VOICES } from "@/core/vocabulary";

// The seam between the product and the engines. The fake engine and the real
// carried engines implement this one interface, so swapping them changes no
// screen, route or table.

// Engine work is slow. Each call answers with how long the real job takes, and
// the caller stores when the result becomes visible.
export type Timed<Value> = { value: Value; takesSeconds: number };

export type BusinessUnderstanding = {
  name: string;
  category: string;
  source: UnderstandingSource;
  understood: UnderstoodItem[];
  primaryColor: string;
  accentColor: string;
  // Null from the fake engine, which reads nothing.
  profile: BusinessProfile | null;
  // Pre-picked answers to the three quick taps; the customer's own tap wins.
  suggested: { audience: (typeof AUDIENCES)[number] | null; nextAction: (typeof NEXT_ACTIONS)[number] | null; voice: (typeof VOICES)[number] | null };
};

export type PhotoCheck = { verdict: PhotoVerdict; rejectReason: string | null };

export type PieceDraft = {
  kind: PieceKind;
  caption: string;
  photoIndex: number;
  looks: LookSpec[];
  storyboard: StoryboardFrame[] | null;
  videoTakesSeconds: number | null;
  takesSeconds: number;
};

export type BrandBrief = {
  name: string;
  category: string;
  offers: string;
  voice: string | null;
  nextAction: string | null;
  primaryColor: string;
  accentColor: string;
};

export interface Engine {
  understandBusiness(input: { websiteUrl: string | null; oneLine: string | null }): Promise<Timed<BusinessUnderstanding>>;
  checkPhoto(input: { fileName: string; width: number; height: number; position: number }): Promise<Timed<PhotoCheck>>;
  makeSet(input: { brand: BrandBrief; photoIds: string[]; runNumber: number }): Promise<PieceDraft[]>;
  makeFromThought(input: { brand: BrandBrief; thought: string; photoIds: string[] }): Promise<PieceDraft[]>;
}
