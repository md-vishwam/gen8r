import { and, asc, eq, isNull } from "drizzle-orm";
import type { Db } from "@/core/db";
import { brands, pieces, runs } from "@/core/schema";
import { isTimeZone, nextSlots, slotsBefore } from "@/core/time";
import { publisher } from "@/engine";

// Remembers the owner's time zone the first time their device names it.
export async function rememberTimeZone(db: Db, brandId: string, zone: string | undefined): Promise<void> {
  if (!zone || !isTimeZone(zone)) return;
  await db.update(brands).set({ timeZone: zone }).where(and(eq(brands.id, brandId), isNull(brands.timeZone)));
}

// Gives each approved post without a time one of its own. Posts of an idea
// with an event day are spread over the days before it; the rest go a day
// apart at the posting hour, around the days already taken. A reel waits for
// the owner while it can only be downloaded.
export async function giveTimes(db: Db, brandId: string): Promise<void> {
  const [brand] = await db.select({ timeZone: brands.timeZone }).from(brands).where(eq(brands.id, brandId));
  const zone = brand?.timeZone ?? "UTC";
  const now = new Date();
  const approved = await db
    .select({ id: pieces.id, kind: pieces.kind, goesOutAt: pieces.goesOutAt, runNumber: pieces.runNumber })
    .from(pieces)
    .where(and(eq(pieces.brandId, brandId), eq(pieces.status, "approved")))
    .orderBy(asc(pieces.runNumber), asc(pieces.createdAt));
  const waiting = approved.filter((piece) => !piece.goesOutAt && (piece.kind !== "reel" || publisher().postsVideo));
  if (waiting.length === 0) return;

  const days = new Map((await db.select({ runNumber: runs.runNumber, eventDay: runs.eventDay }).from(runs).where(eq(runs.brandId, brandId))).map((run) => [run.runNumber, run.eventDay]));
  const timed = new Map<string, Date>();
  for (const runNumber of new Set(waiting.map((piece) => piece.runNumber))) {
    const eventDay = days.get(runNumber);
    const lot = waiting.filter((piece) => piece.runNumber === runNumber);
    const slots = eventDay ? slotsBefore(lot.length, eventDay, zone, now) : [];
    if (slots.length > 0) lot.forEach((piece, index) => timed.set(piece.id, slots[index]));
  }
  const rest = waiting.filter((piece) => !timed.has(piece.id));
  const taken = [...approved.flatMap((piece) => (piece.goesOutAt ? [piece.goesOutAt] : [])), ...timed.values()];
  nextSlots(rest.length, taken, zone, now).forEach((slot, index) => timed.set(rest[index].id, slot));
  for (const [pieceId, slot] of timed) {
    await db.update(pieces).set({ goesOutAt: slot }).where(and(eq(pieces.id, pieceId), isNull(pieces.goesOutAt)));
  }
}
