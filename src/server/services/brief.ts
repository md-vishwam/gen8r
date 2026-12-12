import { and, desc, eq } from "drizzle-orm";
import type { PhotoRecord } from "@/core/contracts";
import type { Db } from "@/core/db";
import { brands, looks, pieces } from "@/core/schema";
import type { BrandBrief, PhotoBrief } from "@/engine/port";

type BrandRow = typeof brands.$inferSelect;

// How many earlier posts the engine is shown so a new lot does not repeat them.
const EARLIER_POSTS = 12;

const STEERS = { launch: "something new they are launching", event: "an event or a date", best_work: "their best work", stay_visible: null } as const;

// What the owner said they want to promote next, in words for the art director.
// Staying visible, or no answer, leaves the art director free.
function steerOf(brand: BrandRow): string | null {
  const kind = brand.focus ? STEERS[brand.focus] : null;
  if (!kind) return brand.focusNote;
  const day = brand.focus === "event" && brand.focusDay ? ` on ${brand.focusDay}` : "";
  return brand.focusNote ? `${kind}${day}: ${brand.focusNote}` : `${kind}${day}`;
}

// Everything the engine knows about a brand when it makes posts.
export function briefFor(brand: BrandRow): BrandBrief {
  const offers = brand.understood.find((item) => item.key === "offers")?.value ?? "";
  const answers = brand.followUps.flatMap((item) => (item.answer ? [{ question: item.question, answer: item.answer }] : []));
  return {
    name: brand.name,
    category: brand.category,
    offers,
    voice: brand.voice,
    nextAction: brand.nextAction,
    audience: brand.audience,
    primaryColor: brand.primaryColor,
    accentColor: brand.accentColor,
    lettering: brand.lettering,
    understood: brand.understood,
    answers,
    profile: brand.profile,
    steer: steerOf(brand),
    worked: [],
  };
}

export function photoBriefs(photos: PhotoRecord[]): PhotoBrief[] {
  return photos.map((photo) => ({ id: photo.id, notes: photo.notes }));
}

// Headlines and captions already made for this brand, newest first.
export async function alreadySaid(db: Db, brandId: string): Promise<string[]> {
  const captions = await db.select({ caption: pieces.caption }).from(pieces).where(eq(pieces.brandId, brandId)).orderBy(desc(pieces.createdAt)).limit(EARLIER_POSTS);
  const headlines = await db.select({ spec: looks.spec }).from(looks).where(and(eq(looks.brandId, brandId), eq(looks.isPicked, true))).orderBy(desc(looks.createdAt)).limit(EARLIER_POSTS);
  return [...headlines.map((row) => row.spec.headline), ...captions.map((row) => row.caption.slice(0, 120))];
}
