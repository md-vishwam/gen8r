import type { BusinessProfile, FollowUp, LookSpec, PhotoNotes, StoryboardFrame, UnderstoodItem } from "@/core/shapes";
import type { AUDIENCES, ImageStyle, Lettering, NEXT_ACTIONS, PhotoVerdict, PieceKind, UnderstandingSource, VOICES } from "@/core/vocabulary";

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
  // At most three questions only the owner can answer.
  followUps: FollowUp[];
};

// Everything the owner has told us since the first read, for the second pass.
export type RefineInput = {
  websiteUrl: string | null;
  oneLine: string | null;
  understood: UnderstoodItem[];
  followUps: FollowUp[];
  choices: { audience: string | null; nextAction: string | null; voice: string | null };
  profile: BusinessProfile | null;
};

export type PhotoCheck = { verdict: PhotoVerdict; rejectReason: string | null; notes: PhotoNotes | null };

// A photo as the art director gets it: its id and what was seen in it.
export type PhotoBrief = { id: string; notes: PhotoNotes | null };

// One picture a lot needs, as an image model prompt and a stock search.
export type ImageWish = { aiPrompt: string; stockQuery: string };
export type FoundImage = { bytes: Buffer; credit: string | null };

export type PieceDraft = {
  kind: PieceKind;
  caption: string;
  hashtags: string[];
  photoIndex: number;
  looks: LookSpec[];
  storyboard: StoryboardFrame[] | null;
  videoTakesSeconds: number | null;
  takesSeconds: number;
};

// "said" in makeSet and makeFromThought is what earlier posts already said, so
// a new lot does not repeat it. "only" names the one kind of post asked for.
export type BrandBrief = {
  name: string;
  category: string;
  offers: string;
  voice: string | null;
  nextAction: string | null;
  audience: string | null;
  primaryColor: string;
  accentColor: string;
  lettering: Lettering | null;
  understood: UnderstoodItem[];
  answers: { question: string; answer: string }[];
  profile: BusinessProfile | null;
  steer: string | null;
  // The brand's best recent posts and their numbers, newest results first.
  worked: string[];
};

export interface Engine {
  understandBusiness(input: { websiteUrl: string | null; oneLine: string | null }): Promise<Timed<BusinessUnderstanding>>;
  // Null when there is nothing better than what is already stored.
  refineBusiness(input: RefineInput): Promise<BusinessProfile | null>;
  checkPhoto(input: { fileName: string; width: number; height: number; position: number; bytes: Buffer }): Promise<Timed<PhotoCheck>>;
  makeSet(input: { brand: BrandBrief; photos: PhotoBrief[]; runNumber: number; said: string[] }): Promise<PieceDraft[]>;
  makeFromThought(input: { brand: BrandBrief; thought: string; photos: PhotoBrief[]; said: string[]; only: PieceKind | null }): Promise<PieceDraft[]>;
  pictureIdea(input: { brand: BrandBrief; thought: string | null; count: number }): Promise<ImageWish[]>;
  makeImage(input: { prompt: string; style: ImageStyle; anchor: Buffer | null }): Promise<Buffer | null>;
  findStock(input: { query: string; count: number }): Promise<FoundImage[]>;
  // A website's logo, colours and fonts, read without a model. Null when it cannot be read.
  readLook(websiteUrl: string): Promise<SiteLook | null>;
}

export type SiteLook = { logoUrl: string | null; colours: string[]; fonts: { headline: string | null; body: string | null } };
