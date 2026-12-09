import { and, asc, eq, isNull } from "drizzle-orm";
import type { Db } from "@/core/db";
import { brands, pieces } from "@/core/schema";
import { isTimeZone, nextSlots } from "@/core/time";
import { publisher } from "@/engine";

// Remembers the owner's time zone the first time their device names it.
export async function rememberTimeZone(db: Db, brandId: string, zone: string | undefined): Promise<void> {
  if (!zone || !isTimeZone(zone)) return;
  await db.update(brands).set({ timeZone: zone }).where(and(eq(brands.id, brandId), isNull(brands.timeZone)));
}

// Gives each approved post without a time one of its own: a day apart, at the
// posting hour, around the days already taken. A reel waits for the owner
// while it can only be downloaded.
export async function giveTimes(db: Db, brandId: string): Promise<void> {
  const [brand] = await db.select({ timeZone: brands.timeZone }).from(brands).where(eq(brands.id, brandId));
  const approved = await db
    .select({ id: pieces.id, kind: pieces.kind, goesOutAt: pieces.goesOutAt })
    .from(pieces)
    .where(and(eq(pieces.brandId, brandId), eq(pieces.status, "approved")))
    .orderBy(asc(pieces.runNumber), asc(pieces.createdAt));
  const waiting = approved.filter((piece) => !piece.goesOutAt && (piece.kind !== "reel" || publisher().postsVideo));
  if (waiting.length === 0) return;
  const taken = approved.flatMap((piece) => (piece.goesOutAt ? [piece.goesOutAt] : []));
  const slots = nextSlots(waiting.length, taken, brand?.timeZone ?? "UTC", new Date());
  for (const [index, piece] of waiting.entries()) {
    await db.update(pieces).set({ goesOutAt: slots[index] }).where(and(eq(pieces.id, piece.id), isNull(pieces.goesOutAt)));
  }
}
