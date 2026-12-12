import { and, asc, desc, eq, gt, inArray, lt } from "drizzle-orm";
import { after } from "next/server";
import type { EditPieceInput, IdeaInput, LookRecord, PhotoRecord, PieceRecord } from "@/core/contracts";
import { getDb, type Db } from "@/core/db";
import { AppError } from "@/core/errors";
import { newId } from "@/core/ids";
import { brands, deliveries, looks, pieces, renders, runs } from "@/core/schema";
import { hasFrames } from "@/core/storyboard";
import { TREATMENTS } from "@/core/vocabulary";
import { engine, publisher } from "@/engine";
import type { PieceDraft } from "@/engine/port";
import { readyAt } from "@/engine/pace";
import { entitlementsFor } from "../entitlements";
import { logStep } from "../steps";
import { loadBrand } from "./brands";
import { alreadySaid, briefFor, photoBriefs } from "./brief";
import { storyboardFrom } from "./frames";
import { listPhotos } from "./photos";
import { settleDeliveries } from "./publishing";
import { settleReel, videoView } from "./reels";
import { whatWorked } from "./results";
import { canFindPictures, LEAST_REEL_PICTURES, ownUsable, picturesForLot, picturesWanted } from "./sourcing";
import { giveTimes, rememberTimeZone } from "./times";

type BrandRow = typeof brands.$inferSelect;
type PieceRow = typeof pieces.$inferSelect;
type LookRow = typeof looks.$inferSelect;

const CAROUSEL_SLIDES = 4;
// A carousel with its own frames adds a cover before them and a card after.
const CAROUSEL_ENDS = 2;

function lookView(row: LookRow, withMark: boolean): LookRecord {
  const version = `${row.updatedAt.getTime()}${withMark ? "m" : ""}`;
  return { ...row, imageUrl: `/api/v1/looks/${row.id}/image?v=${version}` };
}

async function toViews(db: Db, rows: PieceRow[]): Promise<PieceRecord[]> {
  if (rows.length === 0) return [];
  const ids = rows.map((row) => row.id);
  // A post's looks are saved together, so they share a creation time; a fixed
  // order keeps each tile in its place when the pick changes.
  const saved = await db.select().from(looks).where(inArray(looks.pieceId, ids));
  const allLooks = saved.sort((a, b) => TREATMENTS.indexOf(a.treatment) - TREATMENTS.indexOf(b.treatment));
  const allDeliveries = await db.select().from(deliveries).where(inArray(deliveries.pieceId, ids)).orderBy(asc(deliveries.createdAt));
  const reelIds = rows.filter((row) => row.kind === "reel").map((row) => row.id);
  const allRenders = reelIds.length > 0 ? await db.select().from(renders).where(inArray(renders.pieceId, reelIds)).orderBy(desc(renders.createdAt)) : [];
  const now = Date.now();

  return rows.map((row) => {
    const isReady = row.readyAt.getTime() <= now;
    const pieceLooks = isReady ? allLooks.filter((look) => look.pieceId === row.id).map((look) => lookView(look, row.hasGen8rMark)) : [];
    const picked = pieceLooks.find((look) => look.isPicked) ?? pieceLooks[0];
    const version = `${row.updatedAt.getTime()}${row.hasGen8rMark ? "m" : ""}`;
    const frames = row.storyboard?.length ?? 0;
    const slideCount = row.kind !== "carousel" ? frames : row.storyboard ? frames + CAROUSEL_ENDS : CAROUSEL_SLIDES;
    const slideUrls = isReady && hasFrames(row.kind) ? Array.from({ length: slideCount }, (_, index) => `/api/v1/pieces/${row.id}/slides/${index}?v=${version}`) : [];
    const video = videoView(row, allRenders.filter((render) => render.pieceId === row.id), now);
    const imageUrl = !isReady ? null : row.kind === "reel" ? (slideUrls[0] ?? null) : (picked?.imageUrl ?? null);
    const canPost = row.kind !== "reel" || publisher().postsVideo;
    return { ...row, ...video, isReady, canPost, imageUrl, slideUrls, pickedLookId: picked?.id ?? null, looks: pieceLooks, deliveries: allDeliveries.filter((delivery) => delivery.pieceId === row.id) };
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
  await settleReel(db, await loadPiece(pieceId));
  const [view] = await toViews(db, [await loadPiece(pieceId)]);
  return view;
}

export async function listPieces(brandId: string, runNumber?: number): Promise<PieceRecord[]> {
  const db = await getDb();
  const rows = await db
    .select()
    .from(pieces)
    .where(and(eq(pieces.brandId, brandId), runNumber === undefined ? undefined : eq(pieces.runNumber, runNumber)))
    .orderBy(asc(pieces.createdAt));
  for (const row of rows) {
    await settleDeliveries(db, row.id);
    await settleReel(db, row);
  }
  return toViews(db, rows);
}

// A lot that failed to make can be tried again after this long, so a fault
// does not turn every poll into another attempt.
const RETRY_AFTER_MS = 30_000;

// Only one request may make a given lot, however many arrive at once. Making
// takes as long as the art director does, so it runs after the response and
// the screens keep reading until the posts are there.
async function makeLotOnce(db: Db, brandId: string, runNumber: number, make: () => Promise<void>, eventDay: string | null = null, onMade?: () => Promise<void>): Promise<PieceRecord[]> {
  const lot = and(eq(runs.brandId, brandId), eq(runs.runNumber, runNumber));
  await db.delete(runs).where(and(lot, lt(runs.failedAt, new Date(Date.now() - RETRY_AFTER_MS))));
  const claimed = await db.insert(runs).values({ id: newId("run"), brandId, runNumber, eventDay }).onConflictDoNothing().returning({ id: runs.id });
  if (claimed.length > 0) {
    after(async () => {
      try {
        await make();
        await onMade?.().catch((error) => console.error(`[pieces] lot ${runNumber} for ${brandId} was made, but what follows failed`, error));
      } catch (error) {
        console.error(`[pieces] could not make lot ${runNumber} for ${brandId}`, error);
        await db.update(runs).set({ failedAt: new Date() }).where(lot);
      }
    });
  }
  return listPieces(brandId, runNumber);
}

// Makes the posts for one run. Calling it again for the same run returns the
// posts that exist, so a double tap or a reload never makes a second lot.
export async function makeSet(brandId: string, runNumber: number, eventDay: string | null = null, onMade?: () => Promise<void>): Promise<PieceRecord[]> {
  const db = await getDb();
  const existing = await listPieces(brandId, runNumber);
  if (existing.length > 0) return existing;
  return makeLotOnce(db, brandId, runNumber, async () => {
    const brand = await loadBrand(brandId);
    const pictures = await picturesForLot(brand, { runNumber, thought: null, photoIds: [], wanted: picturesWanted("set") });
    const drafts = await engine.makeSet({ brand: { ...briefFor(brand), worked: await whatWorked(db, brandId) }, photos: photoBriefs(pictures), runNumber, said: await alreadySaid(db, brandId) });
    await saveDrafts(db, brand, { runNumber, drafts, photos: pictures, thought: null });
    if (runNumber === 1) await logStep(db, brandId, "first_set_shown", { pieces: drafts.length });
  }, eventDay, onMade);
}

// Each draft is stored with the moment it becomes visible, one after another,
// so the screen can show posts landing as the engine finishes them.
async function saveDrafts(db: Db, brand: BrandRow, lot: { runNumber: number; drafts: PieceDraft[]; photos: PhotoRecord[]; thought: string | null }): Promise<void> {
  const hasGen8rMark = entitlementsFor(brand.plan).publishesWithMark;
  let elapsed = 0;
  for (const draft of lot.drafts) {
    elapsed += draft.takesSeconds;
    const pieceId = newId("piece");
    const lookRows = draft.looks.map((spec, index) => ({ id: newId("look"), brandId: brand.id, pieceId, treatment: spec.treatment, spec, isPicked: index === 0 }));
    await db.insert(pieces).values({
      id: pieceId,
      brandId: brand.id,
      kind: draft.kind,
      runNumber: lot.runNumber,
      caption: draft.caption,
      hashtags: draft.hashtags,
      thought: lot.thought,
      photoId: lot.photos[draft.photoIndex]?.id ?? null,
      storyboard: draft.storyboard,
      readyAt: readyAt(elapsed),
      videoReadyAt: draft.videoTakesSeconds ? readyAt(elapsed + draft.videoTakesSeconds) : null,
      hasGen8rMark,
    });
    if (lookRows.length > 0) await db.insert(looks).values(lookRows);
  }
}

// A double tap sends the same idea twice; the second gets the first's posts.
const SAME_IDEA_MS = 60_000;

async function sameIdeaJustNow(db: Db, brandId: string, thought: string): Promise<number | null> {
  const since = new Date(Date.now() - SAME_IDEA_MS);
  const [found] = await db.select({ runNumber: pieces.runNumber }).from(pieces).where(and(eq(pieces.brandId, brandId), eq(pieces.thought, thought), gt(pieces.createdAt, since))).limit(1);
  return found?.runNumber ?? null;
}

// Posts made from what the customer typed, on the photos they picked. With no
// photos picked the engine gets the library, starting from a different photo
// each time so two ideas do not open on the same picture, topped up with
// found pictures when the owner's packages allow it.
export async function makeFromIdea(brandId: string, input: IdeaInput): Promise<PieceRecord[]> {
  const db = await getDb();
  const repeat = await sameIdeaJustNow(db, brandId, input.thought);
  if (repeat !== null) return listPieces(brandId, repeat);
  const brand = await loadBrand(brandId);
  const [latest] = await db.select({ runNumber: pieces.runNumber }).from(pieces).where(eq(pieces.brandId, brandId)).orderBy(desc(pieces.runNumber)).limit(1);
  const runNumber = (latest?.runNumber ?? 0) + 1;
  if (runNumber > entitlementsFor(brand.plan).runsIncluded) throw new AppError("plan_required", "More posts are part of the plan");

  const own = brand.imagePackages.includes("own") ? ownUsable(await listPhotos(brandId)) : [];
  const hasPictures = input.photoIds.length > 0 || own.length > 0 || canFindPictures(brand);
  if (!hasPictures) throw new AppError("invalid_input", "A photo is needed", "photoIds");
  const forReel = input.photoIds.length > 0 ? input.photoIds.length : canFindPictures(brand) ? LEAST_REEL_PICTURES : own.length;
  if (input.make === "reel" && forReel < LEAST_REEL_PICTURES) throw new AppError("invalid_input", `A reel needs ${LEAST_REEL_PICTURES} photos`, "photoIds");
  const only = input.make === "set" ? null : input.make;

  // A second tap of the same idea lands on the same lot number.
  return makeLotOnce(db, brandId, runNumber, async () => {
    const photos = await picturesForLot(brand, { runNumber, thought: input.thought, photoIds: input.photoIds, wanted: picturesWanted(input.make) });
    if (photos.length === 0) throw new Error("No pictures could be found for this idea");
    const planned = await engine.makeFromThought({ brand: { ...briefFor(brand), worked: await whatWorked(db, brandId) }, thought: input.thought, photos: photoBriefs(photos), said: await alreadySaid(db, brandId), only });
    // A story is the photo post's words and picture, shown full screen.
    const drafts = only === "story" ? planned.filter((draft) => draft.kind === "photo_post").map((draft) => ({ ...draft, kind: "story" as const })) : only ? planned.filter((draft) => draft.kind === only) : planned;
    if (drafts.length === 0) throw new Error(`No ${only} could be made from these pictures`);
    await saveDrafts(db, brand, { runNumber, drafts, photos, thought: input.thought });
    await logStep(db, brandId, "idea_given", { photos: input.photoIds.length, pieces: drafts.length, hasDay: Boolean(input.eventDay) });
  }, input.eventDay ?? null);
}

// A post that is going out or has gone out stays as it was sent.
function mustBeChangeable(piece: PieceRow): void {
  if (piece.status === "publishing" || piece.status === "published") throw new AppError("already_posted", "This post has already gone out");
}

async function touch(db: Db, pieceId: string, patch: Partial<PieceRow>): Promise<void> {
  await db.update(pieces).set({ ...patch, updatedAt: new Date() }).where(eq(pieces.id, pieceId));
}

export async function pickLook(pieceId: string, lookId: string): Promise<PieceRecord> {
  const db = await getDb();
  const piece = await loadPiece(pieceId);
  mustBeChangeable(piece);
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
  mustBeChangeable(piece);
  if (input.spec) {
    const [look] = await db.select().from(looks).where(and(eq(looks.pieceId, pieceId), eq(looks.isPicked, true)));
    if (look) await db.update(looks).set({ spec: { ...look.spec, ...input.spec }, updatedAt: new Date() }).where(eq(looks.id, look.id));
  }
  const storyboard = input.frames ? await storyboardFrom(piece, input.frames) : undefined;
  const hashtags = input.hashtags;
  await touch(db, pieceId, { ...(input.caption === undefined ? {} : { caption: input.caption }), ...(storyboard ? { storyboard } : {}), ...(hashtags ? { hashtags } : {}) });
  await logStep(db, piece.brandId, "piece_edited", { words: Boolean(input.spec), caption: input.caption !== undefined, frames: Boolean(storyboard), hashtags: Boolean(hashtags) });
  return getPiece(pieceId);
}

export async function approvePieces(brandId: string, pieceId?: string, timeZone?: string): Promise<PieceRecord[]> {
  const db = await getDb();
  const scope = pieceId ? and(eq(pieces.brandId, brandId), eq(pieces.id, pieceId)) : eq(pieces.brandId, brandId);
  await db.update(pieces).set({ status: "approved", updatedAt: new Date() }).where(and(scope, eq(pieces.status, "draft")));
  await rememberTimeZone(db, brandId, timeZone);
  await giveTimes(db, brandId);
  const all = await listPieces(brandId);
  if (all.every((piece) => piece.status !== "draft")) await logStep(db, brandId, "all_approved", { pieces: all.length });
  return all;
}

// Moves an approved post's time. The owner sees at least a minute's notice.
export async function setPostTime(pieceId: string, at: Date): Promise<PieceRecord> {
  if (at.getTime() < Date.now() + 60_000) throw new AppError("too_soon", "Pick a time from a minute from now", "at");
  const db = await getDb();
  const [moved] = await db
    .update(pieces)
    .set({ goesOutAt: at, updatedAt: new Date() })
    .where(and(eq(pieces.id, pieceId), eq(pieces.status, "approved")))
    .returning({ id: pieces.id });
  if (!moved) throw new AppError("already_posted", "Only an approved post that has not gone out can move");
  return getPiece(pieceId);
}

// Takes a post out of the queue. Undo puts it back where it was. A post that
// has gone out stays where it is.
export async function rejectPiece(brandId: string, pieceId: string, restoreTo?: "draft" | "approved"): Promise<PieceRecord[]> {
  const db = await getDb();
  const mine = and(eq(pieces.brandId, brandId), eq(pieces.id, pieceId));
  const now = new Date();
  if (restoreTo) await db.update(pieces).set({ status: restoreTo, updatedAt: now }).where(and(mine, eq(pieces.status, "rejected")));
  else await db.update(pieces).set({ status: "rejected", updatedAt: now }).where(and(mine, inArray(pieces.status, ["draft", "approved", "publish_failed"])));
  return listPieces(brandId);
}

export async function removeMark(db: Db, brandId: string): Promise<void> {
  await db.update(pieces).set({ hasGen8rMark: false, updatedAt: new Date() }).where(eq(pieces.brandId, brandId));
}
