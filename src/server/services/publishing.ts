import { and, eq, lte } from "drizzle-orm";
import type { ChannelRecord, PieceRecord } from "@/core/contracts";
import { getDb, type Db } from "@/core/db";
import { AppError } from "@/core/errors";
import { newId } from "@/core/ids";
import { channels, deliveries, pieces } from "@/core/schema";
import type { Channel } from "@/core/vocabulary";
import { engine } from "@/engine";
import { readyAt } from "@/engine/pace";
import { logStep, logStepOnce } from "../steps";
import { loadBrand } from "./brands";

export async function listChannels(brandId: string): Promise<ChannelRecord[]> {
  const db = await getDb();
  return db.select().from(channels).where(eq(channels.brandId, brandId));
}

export async function connectChannel(brandId: string, channel: Channel): Promise<ChannelRecord[]> {
  const db = await getDb();
  const brand = await loadBrand(brandId);
  if (!brand.accountId) throw new AppError("account_required", "Keep your posts before connecting a channel");
  const existing = await listChannels(brandId);
  if (!existing.some((link) => link.channel === channel)) {
    const handle = `@${brand.name.toLowerCase().replace(/[^a-z0-9]+/g, "")}`;
    await db.insert(channels).values({ id: newId("channel"), brandId, channel, handle });
    await logStep(db, brandId, "channel_connected", { channel });
  }
  return listChannels(brandId);
}

// Acceptance is not publication. The provider takes the hand-off at once and
// the platform answers later, so a piece stays "publishing" until that answer
// is read here.
export async function settleDeliveries(db: Db, pieceId: string): Promise<void> {
  const due = await db
    .select()
    .from(deliveries)
    .where(and(eq(deliveries.pieceId, pieceId), eq(deliveries.status, "accepted"), lte(deliveries.settlesAt, new Date())));
  for (const delivery of due) {
    const status = delivery.isRejectionPending ? "rejected" : "confirmed";
    await db.update(deliveries).set({ status, updatedAt: new Date() }).where(eq(deliveries.id, delivery.id));
    await db
      .update(pieces)
      .set({ status: status === "confirmed" ? "published" : "publish_failed", updatedAt: new Date() })
      .where(eq(pieces.id, pieceId));
    if (status === "confirmed") await logStepOnce(db, delivery.brandId, "first_publish", { channel: delivery.channel });
  }
}

export async function publishPiece(pieceId: string, channel: Channel, load: (id: string) => Promise<PieceRecord>): Promise<PieceRecord> {
  const db = await getDb();
  const piece = await load(pieceId);
  const brand = await loadBrand(piece.brandId);
  if (!brand.accountId) throw new AppError("account_required", "Keep your posts before publishing");
  const linked = await listChannels(piece.brandId);
  if (!linked.some((link) => link.channel === channel)) throw new AppError("channel_not_connected", "Connect this channel first");
  if (!piece.isReady) throw new AppError("not_ready", "This piece is still being made");
  if (piece.status === "publishing" || piece.status === "published") return piece;

  const receipt = await engine.publish({ channel });
  await db.insert(deliveries).values({
    id: newId("delivery"),
    brandId: piece.brandId,
    pieceId,
    channel,
    status: "accepted",
    rejectReason: receipt.rejectReason,
    settlesAt: readyAt(receipt.settlesInSeconds),
    isRejectionPending: receipt.willBeRejected,
  });
  await db.update(pieces).set({ status: "publishing", updatedAt: new Date() }).where(eq(pieces.id, pieceId));
  return load(pieceId);
}

export async function recordDownload(pieceId: string, load: (id: string) => Promise<PieceRecord>): Promise<PieceRecord> {
  const db = await getDb();
  const piece = await load(pieceId);
  await db.insert(deliveries).values({ id: newId("delivery"), brandId: piece.brandId, pieceId, channel: "instagram", status: "downloaded" });
  await logStep(db, piece.brandId, "piece_downloaded");
  return load(pieceId);
}
