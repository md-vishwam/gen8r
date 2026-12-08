import { createHash } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/core/db";
import { AppError } from "@/core/errors";
import { looks, photos } from "@/core/schema";
import { slideLook } from "@/core/lookSvg";
import type { PhotoNotes } from "@/core/shapes";
import { renderCaptioned, renderEndCard, renderLook } from "@/engine/render/render";
import { getFile, putFile } from "../storage";
import { loadBrand } from "./brands";
import { listPhotos } from "./photos";
import { loadPiece } from "./pieces";
import type { PieceRecord } from "@/core/contracts";
import type { Picture } from "@/engine/publisher";

const LAST_SLIDE = 3;

// Renders are made on first request and kept under a key built from their
// inputs, so an edit gets a new image and an unchanged piece is never redrawn.
async function cached(inputs: unknown, draw: () => Promise<Buffer>): Promise<Buffer> {
  const hash = createHash("sha1").update(JSON.stringify(inputs)).digest("hex");
  const key = `renders/${hash}.jpg`;
  const kept = await getFile(key);
  if (kept) return kept;
  const bytes = await draw();
  await putFile(key, bytes);
  return bytes;
}

export async function photoBytes(photoId: string | null): Promise<{ bytes: Buffer; key: string; notes: PhotoNotes | null }> {
  const db = await getDb();
  const [photo] = photoId ? await db.select().from(photos).where(eq(photos.id, photoId)) : [];
  const bytes = photo ? await getFile(photo.storageKey) : null;
  if (!photo || !bytes) throw new AppError("not_found", "No photo for this piece");
  return { bytes, key: photo.storageKey, notes: photo.notes };
}

// The closing line on a carousel's card and a reel's last frame.
export function endCardLine(brand: { nextAction: string | null }): string {
  return brand.nextAction ? `${brand.nextAction} to book` : "Get in touch to book";
}

export async function lookImage(lookId: string): Promise<Buffer> {
  const db = await getDb();
  const [look] = await db.select().from(looks).where(eq(looks.id, lookId));
  if (!look) throw new AppError("not_found", "No such look");
  const piece = await loadPiece(look.pieceId);
  const photo = await photoBytes(piece.photoId);
  return cached({ spec: look.spec, photo: photo.key, mark: piece.hasGen8rMark }, () => renderLook(photo.bytes, look.spec, piece.hasGen8rMark));
}

export async function slideImage(pieceId: string, index: number): Promise<Buffer> {
  const piece = await loadPiece(pieceId);
  const brand = await loadBrand(piece.brandId);
  const mark = piece.hasGen8rMark;

  if (piece.kind === "reel") {
    const frame = piece.storyboard?.[index];
    if (!frame) throw new AppError("not_found", "No such frame");
    const photo = await photoBytes(frame.photoId);
    const chip = `0:${String(index * frame.seconds).padStart(2, "0")}`;
    return cached({ frame, photo: photo.key, chip, mark }, () => renderCaptioned(photo.bytes, frame.line, chip, mark));
  }

  const db = await getDb();
  const [picked] = await db.select().from(looks).where(and(eq(looks.pieceId, pieceId), eq(looks.isPicked, true)));
  if (index === 0 && picked) return lookImage(picked.id);
  const inner = (photo: { bytes: Buffer; key: string; notes: PhotoNotes | null }, line: string) => {
    if (!picked) return cached({ slide: line, photo: photo.key, mark }, () => renderCaptioned(photo.bytes, line, "", mark));
    const spec = slideLook(picked.spec, line, photo.notes?.textRoom);
    return cached({ spec, photo: photo.key, mark }, () => renderLook(photo.bytes, spec, mark));
  };

  const frames = piece.storyboard;
  if (index === (frames ? frames.length + 1 : LAST_SLIDE)) {
    const line = endCardLine(brand);
    return cached({ end: brand.name, line, ground: brand.primaryColor }, () => renderEndCard(brand.name, line, brand.primaryColor));
  }
  if (frames) {
    const frame = frames[index - 1];
    if (!frame) throw new AppError("not_found", "No such slide");
    return inner(await photoBytes(frame.photoId), frame.line);
  }

  const offers = (brand.understood.find((item) => item.key === "offers")?.value ?? "").split(",").map((part) => part.trim()).filter(Boolean);

  const usable = (await listPhotos(piece.brandId)).filter((photo) => photo.verdict === "usable");
  const lead = Math.max(usable.findIndex((photo) => photo.id === piece.photoId), 0);
  const pick = usable[(lead + index) % usable.length];
  const photo = await photoBytes(pick?.id ?? piece.photoId);
  return inner(photo, offers[index - 1] ?? offers[0] ?? brand.category);
}

// The pictures that go out with a post: the picked look for a photo post, every
// slide for a carousel. A reel goes out as video, which this does not make.
export async function picturesFor(piece: PieceRecord): Promise<Picture[]> {
  if (piece.kind === "photo_post") {
    const lookId = piece.pickedLookId ?? piece.looks[0]?.id;
    if (!lookId) throw new AppError("not_ready", "This post has no picture yet");
    return [{ bytes: await lookImage(lookId), fileName: "post.jpg" }];
  }
  if (piece.kind === "carousel") {
    const slides = await Promise.all(piece.slideUrls.map((_, index) => slideImage(piece.id, index)));
    return slides.map((bytes, index) => ({ bytes, fileName: `slide-${index + 1}.jpg` }));
  }
  return [];
}
