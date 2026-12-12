import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { asc, eq } from "drizzle-orm";
import sharp from "sharp";
import type { PhotoRecord } from "@/core/contracts";
import { getDb } from "@/core/db";
import { AppError } from "@/core/errors";
import { newId } from "@/core/ids";
import { photos, pieces } from "@/core/schema";
import type { ImagePackage } from "@/core/vocabulary";
import { engine } from "@/engine";
import { waitSeconds } from "@/engine/pace";
import { logStep } from "../steps";
import { fileUrl, putFile } from "../storage";
import { loadBrand } from "./brands";

type PhotoRow = typeof photos.$inferSelect;

export const MAX_FIRST_RUN_PHOTOS = 10;
// After the first set, photos build up into a library the art director picks
// from, so the cap is the library's, not the first set's.
export const MAX_LIBRARY_PHOTOS = 50;
const LONGEST_SIDE = 1620;
const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;
const SAMPLE_NAME = /^[a-z-]+\.jpg$/;

function view(row: PhotoRow): PhotoRecord {
  return { ...row, url: fileUrl(row.storageKey) };
}

export async function listPhotos(brandId: string): Promise<PhotoRecord[]> {
  const db = await getDb();
  const rows = await db.select().from(photos).where(eq(photos.brandId, brandId)).orderBy(asc(photos.createdAt));
  return rows.map(view);
}

async function wait(realSeconds: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, waitSeconds(realSeconds) * 1000));
}

type PictureOrigin = { source: ImagePackage; credit: string | null };
const OWN: PictureOrigin = { source: "own", credit: null };

// Shrinks, stores and checks one picture. An AI picture is kept whatever the
// check says, because it was made on purpose and is not meant to be a photo.
export async function storePicture(brandId: string, fileName: string, bytes: Buffer, origin: PictureOrigin, position: number): Promise<PhotoRecord> {
  if (bytes.length > MAX_UPLOAD_BYTES) throw new AppError("too_large", "That photo is too large to send");
  const normalised = await sharp(bytes)
    .rotate()
    .resize(LONGEST_SIDE, LONGEST_SIDE, { fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: 88 })
    .toBuffer({ resolveWithObject: true })
    .catch(() => {
      throw new AppError("unreadable_photo", "That file is not a photo we can read");
    });

  const id = newId("photo");
  const storageKey = `brands/${brandId}/photos/${id}.jpg`;
  await putFile(storageKey, normalised.data);

  const { width, height } = normalised.info;
  const check = await engine.checkPhoto({ fileName, width, height, position, bytes: normalised.data });
  await wait(check.takesSeconds);
  const madeOnPurpose = origin.source === "ai";
  const verdict = madeOnPurpose ? "usable" : check.value.verdict;
  const rejectReason = madeOnPurpose ? null : check.value.rejectReason;

  const db = await getDb();
  const [row] = await db
    .insert(photos)
    .values({ id, brandId, fileName, storageKey, width, height, verdict, rejectReason, notes: check.value.notes, source: origin.source, credit: origin.credit })
    .returning();
  return view(row);
}

// One photo in, one verdict out, so the screen can tick photos off as they
// are checked instead of waiting on the whole batch. Only the owner's own
// photos count towards the library's cap.
export async function addPhoto(brandId: string, fileName: string, bytes: Buffer): Promise<PhotoRecord> {
  const db = await getDb();
  await loadBrand(brandId);
  const own = (await listPhotos(brandId)).filter((photo) => photo.source === "own");
  const [made] = await db.select({ id: pieces.id }).from(pieces).where(eq(pieces.brandId, brandId)).limit(1);
  const most = made ? MAX_LIBRARY_PHOTOS : MAX_FIRST_RUN_PHOTOS;
  if (own.length >= most) throw new AppError("too_many_photos", `${most} photos is the most for now`);
  return storePicture(brandId, fileName, bytes, OWN, own.length);
}

export async function addSamplePhoto(brandId: string, sampleName: string): Promise<PhotoRecord> {
  if (!SAMPLE_NAME.test(sampleName)) throw new AppError("invalid_input", "Unknown sample photo");
  const bytes = await readFile(join(process.cwd(), "public", "samples", sampleName)).catch(() => {
    throw new AppError("invalid_input", "Unknown sample photo");
  });
  return addPhoto(brandId, sampleName, bytes);
}

export async function finishPhotos(brandId: string): Promise<PhotoRecord[]> {
  const db = await getDb();
  const all = await listPhotos(brandId);
  const usable = all.filter((photo) => photo.verdict === "usable");
  if (usable.length > 0) {
    await logStep(db, brandId, "photos_added", { usable: usable.length, rejected: all.length - usable.length });
    return all;
  }
  await addSamplePhoto(brandId, "floral-arch.jpg");
  await addSamplePhoto(brandId, "table-setting.jpg");
  await logStep(db, brandId, "photos_skipped");
  return listPhotos(brandId);
}
