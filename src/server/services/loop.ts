import { and, desc, eq, isNotNull } from "drizzle-orm";
import type { LoopRecord } from "@/core/contracts";
import { getDb, type Db } from "@/core/db";
import { brands, pieces, runs } from "@/core/schema";
import type { Cadence } from "@/core/vocabulary";
import { entitlementsFor } from "../entitlements";
import { logStep } from "../steps";
import { loadBrand } from "./brands";
import { makeSet } from "./pieces";
import { sendReadyEmail } from "../readyEmail";
import { refreshResults } from "./results";

// The steady routine after the first set: a new set arrives on the owner's
// rhythm, about what they said they want to promote. A set still waiting on
// the owner holds the next one back, so nothing piles up unread.

const DAY_MS = 86_400_000;
const EVERY_DAYS: Record<Cadence, number> = { few_a_week: 3, weekly: 7, fortnightly: 14 };

type BrandRow = typeof brands.$inferSelect;

// Waiting means a post still needs the owner's yes, or a lot is still being made.
async function isWaiting(db: Db, brandId: string): Promise<boolean> {
  const [draft] = await db.select({ id: pieces.id }).from(pieces).where(and(eq(pieces.brandId, brandId), eq(pieces.status, "draft"))).limit(1);
  if (draft) return true;
  const [latest] = await db.select().from(runs).where(eq(runs.brandId, brandId)).orderBy(desc(runs.runNumber)).limit(1);
  if (!latest || latest.failedAt) return false;
  const [made] = await db.select({ id: pieces.id }).from(pieces).where(and(eq(pieces.brandId, brandId), eq(pieces.runNumber, latest.runNumber))).limit(1);
  return !made;
}

async function latestRun(db: Db, brandId: string) {
  const [latest] = await db.select({ runNumber: runs.runNumber, createdAt: runs.createdAt }).from(runs).where(eq(runs.brandId, brandId)).orderBy(desc(runs.runNumber)).limit(1);
  return latest ?? null;
}

function nextSetAt(brand: BrandRow, lastAt: Date | null): Date | null {
  return lastAt ? new Date(lastAt.getTime() + EVERY_DAYS[brand.cadence] * DAY_MS) : null;
}

export async function loopState(brandId: string): Promise<LoopRecord> {
  const db = await getDb();
  const brand = await loadBrand(brandId);
  const last = await latestRun(db, brandId);
  return { cadence: brand.cadence, focus: brand.focus, focusNote: brand.focusNote, focusDay: brand.focusDay, hasReadyEmails: brand.hasReadyEmails, isWaiting: await isWaiting(db, brandId), nextSetAt: nextSetAt(brand, last?.createdAt ?? null) };
}

// An event the owner named, still ahead, is the day the set builds up to.
function eventDayFor(brand: BrandRow, now: Date): string | null {
  if (brand.focus !== "event" || !brand.focusDay) return null;
  return Date.parse(`${brand.focusDay}T00:00:00Z`) > now.getTime() ? brand.focusDay : null;
}

// Makes the next set when it is due, or at once when "now" is asked for, as
// on subscribing. Answers whether a set was started.
export async function makeNextSet(brandId: string, now: Date, rightAway = false): Promise<boolean> {
  const db = await getDb();
  const brand = await loadBrand(brandId);
  if (!brand.accountId || (await isWaiting(db, brandId))) return false;
  const last = await latestRun(db, brandId);
  const runNumber = (last?.runNumber ?? 0) + 1;
  if (runNumber > entitlementsFor(brand.plan).runsIncluded) return false;
  const due = nextSetAt(brand, last?.createdAt ?? null);
  if (!rightAway && due && due > now) return false;
  await makeSet(brandId, runNumber, eventDayFor(brand, now), () => sendReadyEmail(brandId, runNumber));
  await logStep(db, brandId, "set_made_on_schedule", { runNumber, cadence: brand.cadence, focus: brand.focus ?? "none" });
  return true;
}

// Called by the host's scheduler. Post numbers are read first, so a set made
// in the same round learns from them. Each brand is looked at once a round.
export async function makeDueSets(now = new Date()): Promise<{ made: number; waiting: number; resultsRead: number }> {
  const resultsRead = await refreshResults(now);
  const db = await getDb();
  const paying = await db.select({ id: brands.id }).from(brands).where(and(eq(brands.plan, "paid"), isNotNull(brands.accountId)));
  const round = { made: 0, waiting: 0, resultsRead };
  for (const brand of paying) {
    try {
      if (await makeNextSet(brand.id, now)) round.made += 1;
      else round.waiting += 1;
    } catch (error) {
      console.error("[loop]", brand.id, error);
    }
  }
  return round;
}
