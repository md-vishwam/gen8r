import { and, desc, eq, inArray } from "drizzle-orm";
import type { IdeaRecord, PieceRecord } from "@/core/contracts";
import { getDb } from "@/core/db";
import { AppError } from "@/core/errors";
import { pieces, runs } from "@/core/schema";
import { logStep } from "../steps";
import { listPieces } from "./pieces";

// An idea is one lot of posts: what the owner said, the day it builds up to,
// and whether they stopped it. Its posts carry the rest.

export async function listIdeas(brandId: string): Promise<IdeaRecord[]> {
  const db = await getDb();
  const rows = await db.select().from(runs).where(eq(runs.brandId, brandId)).orderBy(desc(runs.runNumber));
  return rows.map((row) => ({ runNumber: row.runNumber, eventDay: row.eventDay, stoppedAt: row.stoppedAt, createdAt: row.createdAt }));
}

// Drops every post of the idea that has not gone out. Posts already out, or
// on their way, stay where they are.
export async function stopIdea(brandId: string, runNumber: number): Promise<PieceRecord[]> {
  const db = await getDb();
  const [run] = await db.update(runs).set({ stoppedAt: new Date() }).where(and(eq(runs.brandId, brandId), eq(runs.runNumber, runNumber))).returning({ id: runs.id });
  if (!run) throw new AppError("not_found", "No such idea");
  const dropped = await db
    .update(pieces)
    .set({ status: "rejected", updatedAt: new Date() })
    .where(and(eq(pieces.brandId, brandId), eq(pieces.runNumber, runNumber), inArray(pieces.status, ["draft", "approved", "publish_failed"])))
    .returning({ id: pieces.id });
  await logStep(db, brandId, "idea_stopped", { runNumber, dropped: dropped.length });
  return listPieces(brandId);
}
