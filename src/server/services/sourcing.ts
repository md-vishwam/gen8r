import { and, count, eq, gte } from "drizzle-orm";
import type { ImageSettings, ImageSettingsInput, PhotoRecord } from "@/core/contracts";
import { getDb } from "@/core/db";
import { AppError } from "@/core/errors";
import { brands, photos } from "@/core/schema";
import { engine } from "@/engine";
import type { IdeaMake } from "@/core/vocabulary";
import type { ImageWish } from "@/engine/port";
import { entitlementsFor } from "../entitlements";
import { logStep } from "../steps";
import { getFile } from "../storage";
import { briefFor } from "./brief";
import { loadBrand } from "./brands";
import { listPhotos, storePicture } from "./photos";

type BrandRow = typeof brands.$inferSelect;

// Enough pictures for what is being made: a reel needs four, a carousel a
// cover and two slides, a photo post one.
const PICTURES_FOR: Record<IdeaMake, number> = { set: 4, photo_post: 1, carousel: 3, reel: 4, story: 1 };
export const LEAST_REEL_PICTURES = PICTURES_FOR.reel;

export function picturesWanted(make: IdeaMake): number {
  return PICTURES_FOR[make];
}

export function ownUsable(all: PhotoRecord[]): PhotoRecord[] {
  return all.filter((photo) => photo.source === "own" && photo.verdict === "usable");
}

function startOfMonth(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
}

export async function aiImagesThisMonth(brandId: string): Promise<number> {
  const db = await getDb();
  const [row] = await db
    .select({ made: count() })
    .from(photos)
    .where(and(eq(photos.brandId, brandId), eq(photos.source, "ai"), gte(photos.createdAt, startOfMonth())));
  return row?.made ?? 0;
}

// True when a lot can be made without any photo of the owner's.
export function canFindPictures(brand: BrandRow): boolean {
  const ai = brand.imagePackages.includes("ai") && entitlementsFor(brand.plan).aiImagesPerMonth > 0;
  return ai || brand.imagePackages.includes("stock");
}

// Used when the art director cannot be asked: the idea itself, pictured plainly.
function plainWishes(brand: BrandRow, thought: string | null, wanted: number): ImageWish[] {
  const about = thought ?? brand.category;
  return Array.from({ length: wanted }, () => ({ aiPrompt: `${about}, for ${brand.name}, a ${brand.category}`, stockQuery: brand.category }));
}

async function makeAiPictures(brand: BrandRow, wishes: ImageWish[], anchor: PhotoRecord | undefined): Promise<PhotoRecord[]> {
  const left = entitlementsFor(brand.plan).aiImagesPerMonth - (await aiImagesThisMonth(brand.id));
  const wanted = Math.max(0, Math.min(wishes.length, left));
  const anchorBytes = anchor ? await getFile(anchor.storageKey) : null;
  const made = await Promise.all(
    wishes.slice(0, wanted).map(async (wish, index) => {
      const bytes = await engine.makeImage({ prompt: wish.aiPrompt, style: brand.imageStyle, anchor: anchorBytes }).catch(() => null);
      return bytes ? storePicture(brand.id, `ai-picture-${index + 1}.jpg`, bytes, { source: "ai", credit: null }, index).catch(() => null) : null;
    }),
  );
  return made.filter((photo): photo is PhotoRecord => photo !== null);
}

async function findStockPictures(brand: BrandRow, wishes: ImageWish[], wanted: number): Promise<PhotoRecord[]> {
  const found: PhotoRecord[] = [];
  for (const [index, wish] of wishes.entries()) {
    if (found.length >= wanted) break;
    const images = await engine.findStock({ query: wish.stockQuery, count: 1 }).catch(() => []);
    for (const image of images) {
      const stored = await storePicture(brand.id, `stock-photo-${index + 1}.jpg`, image.bytes, { source: "stock", credit: image.credit }, index).catch(() => null);
      if (stored?.verdict === "usable") found.push(stored);
    }
  }
  return found;
}

// Pictures for a lot whose owner's photos run short: AI images first, then
// stock, as far as the packages the owner turned on allow.
async function findPictures(brand: BrandRow, thought: string | null, wanted: number, all: PhotoRecord[]): Promise<PhotoRecord[]> {
  if (!canFindPictures(brand)) return [];
  const wishes = await engine.pictureIdea({ brand: briefFor(brand), thought, count: wanted }).catch(() => plainWishes(brand, thought, wanted));
  const anchor = all.find((photo) => photo.isAnchor && photo.verdict === "usable");
  const made = brand.imagePackages.includes("ai") ? await makeAiPictures(brand, wishes, anchor) : [];
  const rest = wishes.slice(made.length);
  const stock = brand.imagePackages.includes("stock") ? await findStockPictures(brand, rest, wanted - made.length) : [];
  const db = await getDb();
  await logStep(db, brand.id, "images_sourced", { ai: made.length, stock: stock.length });
  return [...made, ...stock];
}

// The pictures one lot is made from. Photos the owner picked are used as they
// are; otherwise their own photos lead, starting from a different one each
// lot, and found pictures fill the rest.
export async function picturesForLot(brand: BrandRow, lot: { runNumber: number; thought: string | null; photoIds: string[]; wanted: number }): Promise<PhotoRecord[]> {
  const all = await listPhotos(brand.id);
  const usable = all.filter((photo) => photo.verdict === "usable");
  const picked = lot.photoIds.flatMap((id) => usable.filter((photo) => photo.id === id));
  if (picked.length > 0) return picked;

  const own = brand.imagePackages.includes("own") ? ownUsable(all) : [];
  const start = (lot.runNumber - 1) % Math.max(own.length, 1);
  const rotated = [...own.slice(start), ...own.slice(0, start)];
  const wanted = lot.wanted - rotated.length;
  if (wanted <= 0) return rotated;
  return [...rotated, ...(await findPictures(brand, lot.thought, wanted, all))];
}

export async function imageSettings(brandId: string): Promise<ImageSettings> {
  const brand = await loadBrand(brandId);
  const anchor = (await listPhotos(brandId)).find((photo) => photo.isAnchor);
  return {
    packages: brand.imagePackages,
    style: brand.imageStyle,
    anchorPhotoId: anchor?.id ?? null,
    aiUsed: await aiImagesThisMonth(brandId),
    aiLimit: entitlementsFor(brand.plan).aiImagesPerMonth,
  };
}

export async function updateImageSettings(brandId: string, input: ImageSettingsInput): Promise<ImageSettings> {
  const db = await getDb();
  await loadBrand(brandId);
  const anchor = input.anchorPhotoId ? ownUsable(await listPhotos(brandId)).find((photo) => photo.id === input.anchorPhotoId) : null;
  if (input.anchorPhotoId && !anchor) throw new AppError("invalid_input", "That photo cannot be the anchor", "anchorPhotoId");
  await db.update(brands).set({ imagePackages: input.packages, imageStyle: input.style, updatedAt: new Date() }).where(eq(brands.id, brandId));
  await db.update(photos).set({ isAnchor: false }).where(eq(photos.brandId, brandId));
  if (anchor) await db.update(photos).set({ isAnchor: true }).where(eq(photos.id, anchor.id));
  return imageSettings(brandId);
}
