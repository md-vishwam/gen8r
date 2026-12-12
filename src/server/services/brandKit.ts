import { eq } from "drizzle-orm";
import { after } from "next/server";
import sharp from "sharp";
import type { BrandKitInput, BrandRecord } from "@/core/contracts";
import { getDb } from "@/core/db";
import { AppError } from "@/core/errors";
import { newId } from "@/core/ids";
import { brands } from "@/core/schema";
import { engine } from "@/engine";
import { websiteUrl } from "@/engine/site/safeFetch";
import { putFile } from "../storage";
import { getBrand, loadBrand } from "./brands";

const LOGO_SIDE = 800;
const MAX_LOGO_BYTES = 5 * 1024 * 1024;

// An address as typed ("rajdecor.com.au"), made whole; empty clears it.
function addressOf(raw: string): string | null {
  if (!raw) return null;
  try {
    return websiteUrl(raw).toString();
  } catch {
    throw new AppError("invalid_input", "That does not look like a website address", "websiteUrl");
  }
}

// A new website's logo, colours and fonts replace the old ones as suggestions;
// the colours the owner chose stay theirs.
async function readNewLook(brandId: string, address: string): Promise<void> {
  const look = await engine.readLook(address);
  const brand = await loadBrand(brandId);
  if (!look || !brand.profile) return;
  const db = await getDb();
  await db.update(brands).set({ profile: { ...brand.profile, logoUrl: look.logoUrl, colours: look.colours, fonts: look.fonts } }).where(eq(brands.id, brandId));
}

// The owner's own name, website, colours and lettering. New posts and videos
// use them; posts already made keep the look they were given.
export async function updateBrandKit(brandId: string, input: BrandKitInput): Promise<BrandRecord> {
  const db = await getDb();
  const before = await loadBrand(brandId);
  const { websiteUrl: typed, ...rest } = input;
  const address = typed === undefined ? undefined : addressOf(typed);
  const patch = Object.fromEntries(Object.entries({ ...rest, websiteUrl: address }).filter(([, value]) => value !== undefined));
  if (Object.keys(patch).length > 0) await db.update(brands).set({ ...patch, updatedAt: new Date() }).where(eq(brands.id, brandId));
  if (address && address !== before.websiteUrl) after(() => readNewLook(brandId, address));
  return getBrand(brandId);
}

// A logo the owner sends, kept as a PNG so a transparent background stays.
export async function setLogo(brandId: string, bytes: Buffer): Promise<BrandRecord> {
  const db = await getDb();
  await loadBrand(brandId);
  if (bytes.length > MAX_LOGO_BYTES) throw new AppError("too_large", "That logo is too large to send");
  const png = await sharp(bytes)
    .resize(LOGO_SIDE, LOGO_SIDE, { fit: "inside", withoutEnlargement: true })
    .png()
    .toBuffer()
    .catch(() => {
      throw new AppError("unreadable_photo", "That file is not an image we can read");
    });
  const logoKey = `brands/${brandId}/logo/${newId("photo")}.png`;
  await putFile(logoKey, png);
  await db.update(brands).set({ logoKey, updatedAt: new Date() }).where(eq(brands.id, brandId));
  return getBrand(brandId);
}
