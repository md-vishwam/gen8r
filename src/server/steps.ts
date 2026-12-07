import { and, eq } from "drizzle-orm";
import type { Db } from "@/core/db";
import { newId } from "@/core/ids";
import { stepEvents } from "@/core/schema";
import type { Step } from "@/core/vocabulary";

type Detail = Record<string, string | number | boolean>;

// One call per funnel step. The drop-off report, nudges and lifecycle emails
// all read these rows, so a feature that skips this call is invisible.
export async function logStep(db: Db, brandId: string, step: Step, detail?: Detail): Promise<void> {
  await db.insert(stepEvents).values({ id: newId("stepEvent"), brandId, step, detail: detail ?? null });
}

// For steps that count once per brand, such as the first publish.
export async function logStepOnce(db: Db, brandId: string, step: Step, detail?: Detail): Promise<void> {
  const seen = await db
    .select({ id: stepEvents.id })
    .from(stepEvents)
    .where(and(eq(stepEvents.brandId, brandId), eq(stepEvents.step, step)))
    .limit(1);
  if (seen.length === 0) await logStep(db, brandId, step, detail);
}
