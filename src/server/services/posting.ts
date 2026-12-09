import { and, asc, eq, lte } from "drizzle-orm";
import { getDb } from "@/core/db";
import { AppError } from "@/core/errors";
import { pieces } from "@/core/schema";
import { publisher } from "@/engine";
import { picturesFor } from "./images";
import { getPiece } from "./pieces";
import { listChannels, sendPiece } from "./publishing";

type Round = { posted: number; failed: number; waiting: number };

// Sends every approved post whose time has come. Each post is claimed before
// it is sent, so two rounds running at once never post the same one twice. A
// post that cannot go yet (no account, no channel, a reel) stays approved.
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
    const link = (await listChannels(piece.brandId)).find((candidate) => publisher().postsTo.includes(candidate.channel));
    if (!link || (piece.kind === "reel" && !publisher().postsVideo)) {
      round.waiting += 1;
      continue;
    }
    try {
      const { piece: after, sent } = await sendPiece(piece.id, link.channel, getPiece, picturesFor);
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
