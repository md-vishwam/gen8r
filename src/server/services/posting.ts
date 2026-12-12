import { and, asc, eq, lte } from "drizzle-orm";
import { getDb } from "@/core/db";
import { AppError } from "@/core/errors";
import { pieces } from "@/core/schema";
import { mediaFor } from "./media";
import { getPiece } from "./pieces";
import { listChannels } from "./channels";
import { destinationsFor, sendPiece } from "./publishing";

type Round = { posted: number; failed: number; waiting: number };

// Sends every approved post whose time has come. Each post is claimed before
// it is sent, so two rounds running at once never post the same one twice. A
// post with no account it fits stays approved. Each goes to every linked
// account it fits.
export async function postDue(now = new Date()): Promise<Round> {
  const db = await getDb();
  const due = await db
    .select({ id: pieces.id, brandId: pieces.brandId, kind: pieces.kind })
    .from(pieces)
    .where(and(eq(pieces.status, "approved"), lte(pieces.goesOutAt, now)))
    .orderBy(asc(pieces.goesOutAt))
    .limit(25);
  const round: Round = { posted: 0, failed: 0, waiting: 0 };
  for (const piece of due) {
    if (destinationsFor(piece.kind, await listChannels(piece.brandId)).length === 0) {
      round.waiting += 1;
      continue;
    }
    try {
      const { piece: after, sent } = await sendPiece(piece.id, [], getPiece, mediaFor);
      if (!sent) continue;
      if (after.status === "publish_failed") round.failed += 1;
      else round.posted += 1;
    } catch (error) {
      if (error instanceof AppError) round.waiting += 1;
      else {
        console.error("[posting]", piece.id, error);
        round.failed += 1;
      }
    }
  }
  return round;
}
