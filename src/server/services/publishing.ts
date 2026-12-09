import { and, eq, gt, isNull, lt, notInArray, or } from "drizzle-orm";
import type { ChannelRecord, PieceRecord, PlatformRecord } from "@/core/contracts";
import { getDb, type Db } from "@/core/db";
import { AppError } from "@/core/errors";
import { newId } from "@/core/ids";
import { channels, deliveries, pieces } from "@/core/schema";
import { CHANNELS, type Channel } from "@/core/vocabulary";
import { postWords } from "@/copy/post";
import { publisher } from "@/engine";
import { NotPosted, type Picture } from "@/engine/publisher";
import { logStep, logStepOnce } from "../steps";
import { loadBrand } from "./brands";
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

export async function listChannels(brandId: string): Promise<ChannelRecord[]> {
  const db = await getDb();
  return db.select().from(channels).where(eq(channels.brandId, brandId));
}

// Every platform, with whether an account can be linked there and whether a
// post can go there yet. The answer depends on the publisher in use.
export function listPlatforms(): PlatformRecord[] {
  const sender = publisher();
  return CHANNELS.map((channel) => ({ channel, canConnect: sender.connects.includes(channel), canPost: sender.postsTo.includes(channel) }));
}

export async function connectChannel(brandId: string, channel: Channel): Promise<ChannelRecord[]> {
  const db = await getDb();
  const brand = await loadBrand(brandId);
  if (!brand.accountId) throw new AppError("account_required", "Keep your posts before connecting a channel");
  if (!publisher().connects.includes(channel)) throw new AppError("forbidden", "Connecting this platform is not available yet");
  const existing = await listChannels(brandId);
  if (!existing.some((link) => link.channel === channel)) {
    const link = await publisher().link(channel, brand.name);
    await db.insert(channels).values({ id: newId("channel"), brandId, channel, handle: link.handle, providerProfileKey: link.profileKey });
    await logStep(db, brandId, "channel_connected", { channel });
  }
  return listChannels(brandId);
}

// Forgets the link to a platform. The account itself is untouched, and posts
// that went out stay where they are.
export async function disconnectChannel(brandId: string, channel: Channel): Promise<ChannelRecord[]> {
  const db = await getDb();
  const removed = await db.delete(channels).where(and(eq(channels.brandId, brandId), eq(channels.channel, channel))).returning({ id: channels.id });
  if (removed.length > 0) await logStep(db, brandId, "channel_disconnected", { channel });
  return listChannels(brandId);
}

async function settle(db: Db, delivery: typeof deliveries.$inferSelect, now: Date): Promise<void> {
  const piecePatch = (status: "published" | "publish_failed") => db.update(pieces).set({ status, updatedAt: now }).where(eq(pieces.id, delivery.pieceId));
  if (!delivery.providerPostKey) {
    if (now.getTime() - delivery.createdAt.getTime() < UNCONFIRMED_AFTER_MS) return;
    await db.update(deliveries).set({ status: "rejected", rejectReason: "unconfirmed", updatedAt: now }).where(eq(deliveries.id, delivery.id));
    await piecePatch("publish_failed");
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
    await piecePatch("publish_failed");
    return;
  }
  await db.update(deliveries).set({ status: "confirmed", permalink: outcome.permalink, checkedAt: now, updatedAt: now }).where(eq(deliveries.id, delivery.id));
  if (delivery.status === "accepted") {
    await piecePatch("published");
    await logStepOnce(db, delivery.brandId, "first_publish", { channel: delivery.channel });
  }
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
}

function captionFor(piece: PieceRecord): string {
  return fullCaption(piece.caption, piece.hashtags, piece.hasGen8rMark ? [postWords.tag] : []);
}

// One tap posts once. The piece is claimed before anything is sent, so a
// second tap, or a second tab, finds it already publishing and sends nothing.
export async function publishPiece(
  pieceId: string,
  channel: Channel,
  load: (id: string) => Promise<PieceRecord>,
  picturesFor: (piece: PieceRecord) => Promise<Picture[]>,
): Promise<PieceRecord> {
  return (await sendPiece(pieceId, channel, load, picturesFor)).piece;
}

// As publishPiece, and says whether this call was the one that sent it: a post
// already claimed by another call is left alone.
export async function sendPiece(
  pieceId: string,
  channel: Channel,
  load: (id: string) => Promise<PieceRecord>,
  picturesFor: (piece: PieceRecord) => Promise<Picture[]>,
): Promise<{ piece: PieceRecord; sent: boolean }> {
  const db = await getDb();
  const piece = await load(pieceId);
  const brand = await loadBrand(piece.brandId);
  if (!brand.accountId) throw new AppError("account_required", "Keep your posts before publishing");
  const link = (await listChannels(piece.brandId)).find((candidate) => candidate.channel === channel);
  if (!link) throw new AppError("channel_not_connected", "Connect this channel first");
  if (!piece.isReady) throw new AppError("not_ready", "This piece is still being made");
  const sender = publisher();
  if (!sender.postsTo.includes(channel)) throw new AppError("forbidden", "Posting to this platform is not available yet");
  if (piece.kind === "reel" && !sender.postsVideo) throw new AppError("not_ready", "Reels can be downloaded for now");
  const pictures = await picturesFor(piece);

  const [claimed] = await db
    .update(pieces)
    .set({ status: "publishing", updatedAt: new Date() })
    .where(and(eq(pieces.id, pieceId), notInArray(pieces.status, ["publishing", "published", "rejected"])))
    .returning({ id: pieces.id });
  if (!claimed) return { piece: await load(pieceId), sent: false };

  const delivery = { id: newId("delivery"), brandId: piece.brandId, pieceId, channel };
  try {
    const { postKey } = await sender.publish({ channel, profileKey: link.providerProfileKey, caption: captionFor(piece), pictures });
    await db.insert(deliveries).values({ ...delivery, status: "accepted", providerPostKey: postKey });
  } catch (error) {
    if (error instanceof NotPosted || error instanceof AppError) {
      console.error("[publish] nothing was posted:", error.message);
      await db.insert(deliveries).values({ ...delivery, status: "rejected", rejectReason: "refused" });
      await db.update(pieces).set({ status: "publish_failed", updatedAt: new Date() }).where(eq(pieces.id, pieceId));
    } else {
      // The provider may have taken it. It is never sent again by us; the
      // customer is told to look on the platform before trying again.
      console.error("[publish] the answer to a hand-off was lost:", error);
      await db.insert(deliveries).values({ ...delivery, status: "accepted", providerPostKey: null });
    }
  }
  return { piece: await load(pieceId), sent: true };
}

export async function recordDownload(pieceId: string, load: (id: string) => Promise<PieceRecord>): Promise<PieceRecord> {
  const db = await getDb();
  const piece = await load(pieceId);
  await db.insert(deliveries).values({ id: newId("delivery"), brandId: piece.brandId, pieceId, channel: "instagram", status: "downloaded" });
  await logStep(db, piece.brandId, "piece_downloaded");
  return load(pieceId);
}

