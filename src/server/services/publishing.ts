import { and, eq, gt, inArray, isNull, lt, notInArray, or } from "drizzle-orm";
import type { ChannelRecord, PieceRecord } from "@/core/contracts";
import { getDb, type Db } from "@/core/db";
import { needsPlacement, takes } from "@/core/destinations";
import { AppError } from "@/core/errors";
import { newId } from "@/core/ids";
import { deliveries, photos, pieces } from "@/core/schema";
import type { Channel, PieceKind } from "@/core/vocabulary";
import { postWords } from "@/copy/post";
import { publisher } from "@/engine";
import { type Media, NotPosted } from "@/engine/publisher";
import { logStep, logStepOnce } from "../steps";
import { loadBrand } from "./brands";
import { listChannels } from "./channels";
import { fullCaption } from "@/core/hashtags";

const SECOND_MS = 1000;
const MINUTE_MS = 60 * SECOND_MS;
// The platform is asked again at most this often, however often the screen asks us.
const CHECK_EVERY_MS = 5 * SECOND_MS;
// Instagram says "published" first and gives the post's address a little later.
const PERMALINK_WAIT_MS = 15 * MINUTE_MS;
// A hand-off whose answer was lost is never retried by us. After this long the
// customer is told to look on the platform before trying again.
const UNCONFIRMED_AFTER_MS = 10 * MINUTE_MS;

// A piece is live once any platform has it, still posting while any hand-off
// awaits an answer, and turned down only when every platform said no.
async function settlePiece(db: Db, pieceId: string, brandId: string, now: Date): Promise<void> {
  const sent = (await db.select().from(deliveries).where(eq(deliveries.pieceId, pieceId))).filter((delivery) => delivery.status !== "downloaded");
  const live = sent.find((delivery) => delivery.status === "confirmed");
  const status = live ? "published" : sent.some((delivery) => delivery.status === "accepted") ? "publishing" : "publish_failed";
  const [changed] = await db
    .update(pieces)
    .set({ status, updatedAt: now })
    .where(and(eq(pieces.id, pieceId), eq(pieces.status, "publishing")))
    .returning({ id: pieces.id });
  if (changed && live) await logStepOnce(db, brandId, "first_publish", { channel: live.channel });
}

async function settle(db: Db, delivery: typeof deliveries.$inferSelect, now: Date): Promise<void> {
  if (!delivery.providerPostKey) {
    if (now.getTime() - delivery.createdAt.getTime() < UNCONFIRMED_AFTER_MS) return;
    await db.update(deliveries).set({ status: "rejected", rejectReason: "unconfirmed", updatedAt: now }).where(eq(deliveries.id, delivery.id));
    return;
  }
  const outcome = await publisher()
    .check(delivery.providerPostKey)
    .catch((error) => {
      console.error(`[publish] could not check post ${delivery.providerPostKey}`, error);
      return null;
    });
  if (!outcome || outcome.state === "waiting") {
    await db.update(deliveries).set({ checkedAt: now }).where(eq(deliveries.id, delivery.id));
    return;
  }
  if (outcome.state === "refused") {
    await db.update(deliveries).set({ status: "rejected", rejectReason: "refused", checkedAt: now, updatedAt: now }).where(eq(deliveries.id, delivery.id));
    return;
  }
  await db.update(deliveries).set({ status: "confirmed", permalink: outcome.permalink, checkedAt: now, updatedAt: now }).where(eq(deliveries.id, delivery.id));
}

// Acceptance is not publication. The provider takes the hand-off at once and
// the platform answers later, so a piece stays "publishing" until that answer
// is read here. A live post is asked again for its address until it has one.
export async function settleDeliveries(db: Db, pieceId: string): Promise<void> {
  const now = new Date();
  const due = await db
    .select()
    .from(deliveries)
    .where(
      and(
        eq(deliveries.pieceId, pieceId),
        or(eq(deliveries.status, "accepted"), and(eq(deliveries.status, "confirmed"), isNull(deliveries.permalink), gt(deliveries.createdAt, new Date(now.getTime() - PERMALINK_WAIT_MS)))),
        or(isNull(deliveries.checkedAt), lt(deliveries.checkedAt, new Date(now.getTime() - CHECK_EVERY_MS))),
      ),
    );
  for (const delivery of due) await settle(db, delivery, now);
  const [piece] = await db.select({ brandId: pieces.brandId, status: pieces.status }).from(pieces).where(eq(pieces.id, pieceId));
  if (piece?.status === "publishing") await settlePiece(db, pieceId, piece.brandId, now);
}

// Stories carry no caption on Instagram or Facebook; the words are on the picture.
function captionFor(piece: PieceRecord): string {
  if (piece.kind === "story") return "";
  return fullCaption(piece.caption, piece.hashtags, piece.hasGen8rMark ? [postWords.tag] : []);
}

// Every linked account whose platform takes this kind of post and knows where
// on the account it lands. Only these are offered, and only these are sent to.
export function destinationsFor(kind: PieceKind, links: ChannelRecord[]): ChannelRecord[] {
  const sender = publisher();
  return links.filter((link) => sender.postsTo.includes(link.channel) && takes(link.channel, kind) && (!needsPlacement(link.channel) || link.placementKey) && (kind !== "reel" || sender.postsVideo));
}

// A YouTube video and a Pin show a title: the headline on the picked look, or
// the caption's first sentence.
function titleFor(piece: PieceRecord): string {
  const picked = piece.looks.find((look) => look.id === piece.pickedLookId) ?? piece.looks[0];
  return picked?.spec.headline || piece.caption.split(/(?<=[.!?])\s/)[0] || piece.caption;
}

async function usesAiPictures(db: Db, piece: PieceRecord): Promise<boolean> {
  const ids = [piece.photoId, ...(piece.storyboard ?? []).map((frame) => frame.photoId)].filter((id): id is string => Boolean(id));
  if (ids.length === 0) return false;
  const used = await db.select({ source: photos.source }).from(photos).where(inArray(photos.id, ids));
  return used.some((photo) => photo.source === "ai");
}

// One tap posts once. The piece is claimed before anything is sent, so a
// second tap, or a second tab, finds it already publishing and sends nothing.
// "only" narrows the accounts it goes to; empty sends to every one that fits.
export async function publishPiece(pieceId: string, only: Channel[], load: (id: string) => Promise<PieceRecord>, mediaFor: (piece: PieceRecord) => Promise<Media>): Promise<PieceRecord> {
  return (await sendPiece(pieceId, only, load, mediaFor)).piece;
}

// As publishPiece, and says whether this call was the one that sent it: a post
// already claimed by another call is left alone.
export async function sendPiece(
  pieceId: string,
  only: Channel[],
  load: (id: string) => Promise<PieceRecord>,
  mediaFor: (piece: PieceRecord) => Promise<Media>,
): Promise<{ piece: PieceRecord; sent: boolean }> {
  const db = await getDb();
  const piece = await load(pieceId);
  const brand = await loadBrand(piece.brandId);
  if (!brand.accountId) throw new AppError("account_required", "Keep your posts before publishing");
  const targets = destinationsFor(piece.kind, await listChannels(piece.brandId)).filter((link) => only.length === 0 || only.includes(link.channel));
  if (targets.length === 0) throw new AppError("channel_not_connected", "Connect an account this post can go to");
  if (!piece.isReady) throw new AppError("not_ready", "This piece is still being made");
  const media = await mediaFor(piece);
  const shared = { kind: piece.kind, caption: captionFor(piece), title: titleFor(piece), media, isMadeWithAi: await usesAiPictures(db, piece) };

  const [claimed] = await db
    .update(pieces)
    .set({ status: "publishing", updatedAt: new Date() })
    .where(and(eq(pieces.id, pieceId), notInArray(pieces.status, ["publishing", "published", "rejected"])))
    .returning({ id: pieces.id });
  if (!claimed) return { piece: await load(pieceId), sent: false };

  for (const link of targets) {
    const delivery = { id: newId("delivery"), brandId: piece.brandId, pieceId, channel: link.channel };
    try {
      const { postKey } = await publisher().publish({ ...shared, channel: link.channel, profileKey: link.providerProfileKey, placementKey: link.placementKey });
      await db.insert(deliveries).values({ ...delivery, status: "accepted", providerPostKey: postKey });
    } catch (error) {
      if (error instanceof NotPosted || error instanceof AppError) {
        console.error(`[publish] nothing was posted to ${link.channel}:`, error.message);
        await db.insert(deliveries).values({ ...delivery, status: "rejected", rejectReason: "refused" });
      } else {
        // The provider may have taken it. It is never sent again by us; the
        // customer is told to look on the platform before trying again.
        console.error(`[publish] the answer to a ${link.channel} hand-off was lost:`, error);
        await db.insert(deliveries).values({ ...delivery, status: "accepted", providerPostKey: null });
      }
    }
  }
  await settlePiece(db, pieceId, piece.brandId, new Date());
  return { piece: await load(pieceId), sent: true };
}

export async function recordDownload(pieceId: string, load: (id: string) => Promise<PieceRecord>): Promise<PieceRecord> {
  const db = await getDb();
  const piece = await load(pieceId);
  await db.insert(deliveries).values({ id: newId("delivery"), brandId: piece.brandId, pieceId, channel: "instagram", status: "downloaded" });
  await logStep(db, piece.brandId, "piece_downloaded");
  return load(pieceId);
}

