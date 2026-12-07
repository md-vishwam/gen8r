import type { LookSpec, StoryboardFrame, UnderstoodItem } from "@/core/shapes";
import type { PhotoVerdict, PieceKind, UnderstandingSource } from "@/core/vocabulary";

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

export type PublishReceipt = { settlesInSeconds: number; willBeRejected: boolean; rejectReason: string | null };

export interface Engine {
  understandBusiness(input: { websiteUrl: string | null; oneLine: string | null }): Promise<Timed<BusinessUnderstanding>>;
  checkPhoto(input: { fileName: string; width: number; height: number; position: number }): Promise<Timed<PhotoCheck>>;
  makeSet(input: { brand: BrandBrief; photoIds: string[]; runNumber: number }): Promise<PieceDraft[]>;
  makeFromThought(input: { brand: BrandBrief; thought: string; photoIds: string[] }): Promise<PieceDraft[]>;
  publish(input: { channel: string }): Promise<PublishReceipt>;
}
