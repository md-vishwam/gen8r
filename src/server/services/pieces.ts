import { and, asc, eq, inArray } from "drizzle-orm";
import type { EditPieceInput, LookRecord, PieceRecord } from "@/core/contracts";
import { getDb, type Db } from "@/core/db";
import { AppError } from "@/core/errors";
import { newId } from "@/core/ids";
import { deliveries, looks, pieces } from "@/core/schema";
import { engine } from "@/engine";
import { readyAt } from "@/engine/pace";
import { entitlementsFor } from "../entitlements";
import { logStep } from "../steps";
import { loadBrand } from "./brands";
import { listPhotos } from "./photos";
import { settleDeliveries } from "./publishing";

type PieceRow = typeof pieces.$inferSelect;
type LookRow = typeof looks.$inferSelect;

const CAROUSEL_SLIDES = 4;

function lookView(row: LookRow, withMark: boolean): LookRecord {
  const version = `${row.updatedAt.getTime()}${withMark ? "m" : ""}`;
  return { ...row, imageUrl: `/api/v1/looks/${row.id}/image?v=${version}` };
}

async function toViews(db: Db, rows: PieceRow[]): Promise<PieceRecord[]> {
  if (rows.length === 0) return [];
  const ids = rows.map((row) => row.id);
  const allLooks = await db.select().from(looks).where(inArray(looks.pieceId, ids)).orderBy(asc(looks.createdAt));
  const allDeliveries = await db.select().from(deliveries).where(inArray(deliveries.pieceId, ids)).orderBy(asc(deliveries.createdAt));
  const now = Date.now();

  return rows.map((row) => {
    const isReady = row.readyAt.getTime() <= now;
    const pieceLooks = isReady ? allLooks.filter((look) => look.pieceId === row.id).map((look) => lookView(look, row.hasGen8rMark)) : [];
    const picked = pieceLooks.find((look) => look.isPicked) ?? pieceLooks[0];
    const version = `${row.updatedAt.getTime()}${row.hasGen8rMark ? "m" : ""}`;
    const slideCount = row.kind === "carousel" ? CAROUSEL_SLIDES : (row.storyboard?.length ?? 0);
    const slideUrls = isReady && row.kind !== "photo_post" ? Array.from({ length: slideCount }, (_, index) => `/api/v1/pieces/${row.id}/slides/${index}?v=${version}`) : [];
    const videoStatus = row.kind !== "reel" ? "none" : row.videoReadyAt && row.videoReadyAt.getTime() <= now ? "ready" : "rendering";
    const imageUrl = !isReady ? null : row.kind === "reel" ? (slideUrls[0] ?? null) : (picked?.imageUrl ?? null);
    return { ...row, isReady, videoStatus, imageUrl, slideUrls, pickedLookId: picked?.id ?? null, looks: pieceLooks, deliveries: allDeliveries.filter((delivery) => delivery.pieceId === row.id) };
  });
}

export async function loadPiece(pieceId: string): Promise<PieceRow> {
  const db = await getDb();
  const [row] = await db.select().from(pieces).where(eq(pieces.id, pieceId));
  if (!row) throw new AppError("not_found", "No such piece");
  return row;
}

export async function getPiece(pieceId: string): Promise<PieceRecord> {
  const db = await getDb();
  await settleDeliveries(db, pieceId);
  const [view] = await toViews(db, [await loadPiece(pieceId)]);
  return view;
}

export async function listPieces(brandId: string, weekNumber: number): Promise<PieceRecord[]> {
  const db = await getDb();
  const rows = await db
    .select()
    .from(pieces)
    .where(and(eq(pieces.brandId, brandId), eq(pieces.weekNumber, weekNumber)))
    .orderBy(asc(pieces.createdAt));
  for (const row of rows) await settleDeliveries(db, row.id);
  return toViews(db, rows);
}

// Makes one week's set. Calling it again for the same week returns the set
// that exists, so a double tap or a reload never makes a second one.
export async function makeSet(brandId: string, weekNumber: number): Promise<PieceRecord[]> {
  const db = await getDb();
  const existing = await listPieces(brandId, weekNumber);
  if (existing.length > 0) return existing;

  const brand = await loadBrand(brandId);
  const usable = (await listPhotos(brandId)).filter((photo) => photo.verdict === "usable");
  const offers = brand.understood.find((item) => item.key === "offers")?.value ?? "";
  const drafts = await engine.makeSet({
    brand: { name: brand.name, category: brand.category, offers, voice: brand.voice, nextAction: brand.nextAction, primaryColor: brand.primaryColor, accentColor: brand.accentColor },
    photoIds: usable.map((photo) => photo.id),
    weekNumber,
  });

  const hasGen8rMark = entitlementsFor(brand.plan).publishesWithMark;
  let elapsed = 0;
  for (const draft of drafts) {
    elapsed += draft.takesSeconds;
    const pieceId = newId("piece");
    const lookRows = draft.looks.map((spec, index) => ({ id: newId("look"), brandId, pieceId, treatment: spec.treatment, spec, isPicked: index === 0 }));
    await db.insert(pieces).values({
      id: pieceId,
      brandId,
      kind: draft.kind,
      weekNumber,
      caption: draft.caption,
      photoId: usable[draft.photoIndex]?.id ?? null,
      storyboard: draft.storyboard,
      readyAt: readyAt(elapsed),
      videoReadyAt: draft.videoTakesSeconds ? readyAt(elapsed + draft.videoTakesSeconds) : null,
      hasGen8rMark,
    });
    if (lookRows.length > 0) await db.insert(looks).values(lookRows);
  }
  if (weekNumber === 1) await logStep(db, brandId, "first_set_shown", { pieces: drafts.length });
  return listPieces(brandId, weekNumber);
}

async function touch(db: Db, pieceId: string, patch: Partial<PieceRow>): Promise<void> {
  await db.update(pieces).set({ ...patch, updatedAt: new Date() }).where(eq(pieces.id, pieceId));
}

export async function pickLook(pieceId: string, lookId: string): Promise<PieceRecord> {
  const db = await getDb();
  const piece = await loadPiece(pieceId);
  const [look] = await db.select().from(looks).where(and(eq(looks.id, lookId), eq(looks.pieceId, pieceId)));
  if (!look) throw new AppError("not_found", "No such look");
  await db.update(looks).set({ isPicked: false }).where(eq(looks.pieceId, pieceId));
  await db.update(looks).set({ isPicked: true }).where(eq(looks.id, lookId));
  await touch(db, pieceId, {});
  await logStep(db, piece.brandId, "look_picked", { treatment: look.treatment });
  return getPiece(pieceId);
}

export async function editPiece(pieceId: string, input: EditPieceInput): Promise<PieceRecord> {
  const db = await getDb();
  const piece = await loadPiece(pieceId);
  if (input.spec) {
    const [look] = await db.select().from(looks).where(and(eq(looks.pieceId, pieceId), eq(looks.isPicked, true)));
    if (look) await db.update(looks).set({ spec: { ...look.spec, ...input.spec }, updatedAt: new Date() }).where(eq(looks.id, look.id));
  }
  await touch(db, pieceId, input.caption === undefined ? {} : { caption: input.caption });
  await logStep(db, piece.brandId, "piece_edited", { words: Boolean(input.spec), caption: input.caption !== undefined });
  return getPiece(pieceId);
}

export async function approvePieces(brandId: string, weekNumber: number, pieceId?: string): Promise<PieceRecord[]> {
  const db = await getDb();
  const scope = pieceId ? and(eq(pieces.brandId, brandId), eq(pieces.id, pieceId)) : and(eq(pieces.brandId, brandId), eq(pieces.weekNumber, weekNumber));
  await db.update(pieces).set({ status: "approved", updatedAt: new Date() }).where(and(scope, eq(pieces.status, "draft")));
  const all = await listPieces(brandId, weekNumber);
  if (all.every((piece) => piece.status !== "draft")) await logStep(db, brandId, "week_approved", { week: weekNumber });
  return all;
}

export async function removeMark(db: Db, brandId: string): Promise<void> {
  await db.update(pieces).set({ hasGen8rMark: false, updatedAt: new Date() }).where(eq(pieces.brandId, brandId));
}
