import { count, countDistinct, desc, eq } from "drizzle-orm";
import type { BrandRecord, FocusInput, FunnelRecord, StepEventRecord } from "@/core/contracts";
import { getDb } from "@/core/db";
import { stepEvents } from "@/core/schema";
import { STEPS, type ReviewMode } from "@/core/vocabulary";
import { logStep } from "../steps";
import { updateBrand } from "./brands";
import { removeMark } from "./pieces";
import { makeNextSet } from "./loop";

// Paying removes the Gen8r mark from every piece, including ones already made.
export async function subscribe(brandId: string): Promise<BrandRecord> {
  const db = await getDb();
  const brand = await updateBrand(brandId, { plan: "paid" });
  await removeMark(db, brandId);
  await logStep(db, brandId, "subscribed");
  await makeNextSet(brandId, new Date(), true);
  return brand;
}

export async function answerFocus(brandId: string, input: FocusInput): Promise<BrandRecord> {
  const db = await getDb();
  const brand = await updateBrand(brandId, { focus: input.focus, focusNote: input.focusNote ?? null, focusDay: input.focus === "event" ? (input.focusDay ?? null) : null, ...(input.cadence ? { cadence: input.cadence } : {}), ...(input.hasReadyEmails === undefined ? {} : { hasReadyEmails: input.hasReadyEmails }) });
  await logStep(db, brandId, "question_answered", { focus: input.focus });
  return brand;
}

export async function setReviewMode(brandId: string, reviewMode: ReviewMode): Promise<BrandRecord> {
  return updateBrand(brandId, { reviewMode });
}

export async function funnel(): Promise<FunnelRecord> {
  const db = await getDb();
  const rows = await db
    .select({ step: stepEvents.step, brands: countDistinct(stepEvents.brandId), events: count() })
    .from(stepEvents)
    .groupBy(stepEvents.step);
  return STEPS.map((step) => ({ step, brands: rows.find((row) => row.step === step)?.brands ?? 0 }));
}

export async function brandSteps(brandId: string): Promise<StepEventRecord[]> {
  const db = await getDb();
  return db.select().from(stepEvents).where(eq(stepEvents.brandId, brandId)).orderBy(desc(stepEvents.createdAt));
}
