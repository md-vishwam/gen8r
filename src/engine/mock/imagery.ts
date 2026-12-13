import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { BrandBrief, FoundImage, PhotoBrief, PicturePlan } from "../port";

// Stand-in pictures: the sample photos shipped with the app, picked by the
// words asked for, so a lot made without a model still has varied pictures.

const SAMPLES = ["centrepiece", "evening-lights", "floral-arch", "garland-swing", "marigold-door", "stage-drapes", "sweet-tray", "table-setting"];

function pickFor(words: string, offset = 0): string {
  const sum = [...words].reduce((total, letter) => total + letter.charCodeAt(0), 0);
  return SAMPLES[(sum + offset) % SAMPLES.length];
}

async function sample(name: string): Promise<Buffer> {
  return readFile(join(process.cwd(), "public", "samples", `${name}.jpg`));
}

// A named landmark in the idea stands in for the real place-spotting, and an
// own photo "fits" when its description names it.
const LANDMARK = /\b(?:Mount|Lake|Fort|Temple)\s+[A-Z][a-z]+/;

export function standInPlan(brand: BrandBrief, thought: string | null, count: number, own: PhotoBrief[]): PicturePlan {
  const about = thought ?? (brand.offers || brand.category);
  const place = thought ? (LANDMARK.exec(thought)?.[0] ?? null) : null;
  const ownFits = place ? own.filter((photo) => photo.notes?.description.includes(place)).map((photo) => photo.id) : [];
  const wishes = Array.from({ length: count }, (_, index) => ({ aiPrompt: `${about}, scene ${index + 1}`, stockQuery: place ? `${place} ${index + 1}` : `${brand.category} ${index + 1}` }));
  return { place, ownFits, wishes };
}

export async function standInImage(prompt: string): Promise<Buffer> {
  return sample(pickFor(prompt));
}

export async function standInStock(query: string, count: number): Promise<FoundImage[]> {
  const names = Array.from({ length: count }, (_, index) => pickFor(query, index + 3));
  return Promise.all(names.map(async (name) => ({ bytes: await sample(name), credit: "Photo by a sample photographer on Pexels" })));
}
