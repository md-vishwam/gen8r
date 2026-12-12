import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { BrandBrief, FoundImage, ImageWish } from "../port";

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

export function standInWishes(brand: BrandBrief, thought: string | null, count: number): ImageWish[] {
  const about = thought ?? (brand.offers || brand.category);
  return Array.from({ length: count }, (_, index) => ({ aiPrompt: `${about}, scene ${index + 1}`, stockQuery: `${brand.category} ${index + 1}` }));
}

export async function standInImage(prompt: string): Promise<Buffer> {
  return sample(pickFor(prompt));
}

export async function standInStock(query: string, count: number): Promise<FoundImage[]> {
  const names = Array.from({ length: count }, (_, index) => pickFor(query, index + 3));
  return Promise.all(names.map(async (name) => ({ bytes: await sample(name), credit: "Photo by a sample photographer on Pexels" })));
}
