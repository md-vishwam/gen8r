import { and, desc, eq, gt, inArray, isNotNull, isNull, lt, or } from "drizzle-orm";
import { getDb, type Db } from "@/core/db";
import { deliveries, looks, pieces } from "@/core/schema";
import { publisher } from "@/engine";

// How live posts did, read back from the platforms. The numbers show on the
// owner's posted posts and tell the art director what worked.

const HOUR_MS = 3_600_000;
// Platforms keep counting for a while; after a month a post's numbers settle.
const FOLLOWED_FOR_MS = 30 * 24 * HOUR_MS;
const READ_EVERY_MS = 6 * HOUR_MS;
const BEST_SHOWN = 2;
const LOOKS_BACK_MS = 60 * 24 * HOUR_MS;

export async function refreshResults(now = new Date()): Promise<number> {
  const db = await getDb();
  const due = await db
    .select({ id: deliveries.id, postKey: deliveries.providerPostKey })
    .from(deliveries)
    .where(
      and(
        eq(deliveries.status, "confirmed"),
        isNotNull(deliveries.providerPostKey),
        gt(deliveries.createdAt, new Date(now.getTime() - FOLLOWED_FOR_MS)),
        or(isNull(deliveries.metricsAt), lt(deliveries.metricsAt, new Date(now.getTime() - READ_EVERY_MS))),
      ),
    );
  if (due.length === 0) return 0;
  const found = await publisher()
    .results(due.flatMap((delivery) => (delivery.postKey ? [delivery.postKey] : [])))
    .catch((error) => {
      console.error("[results] could not read post numbers", error);
      return new Map<string, Record<string, number>>();
    });
  for (const delivery of due) {
    const metrics = delivery.postKey ? found.get(delivery.postKey) : undefined;
    await db.update(deliveries).set({ metricsAt: now, ...(metrics ? { metrics } : {}) }).where(eq(deliveries.id, delivery.id));
  }
  return found.size;
}

// Engagement counts more than being seen: a save, share or follow shows
// someone cared, a view may not.
function scoreOf(metrics: Record<string, number>): number {
  const weight: Record<string, number> = { likes: 1, comments: 3, replies: 3, saved: 3, shares: 3, reposts: 3, follows: 5, clicks: 2, outbound_clicks: 2, profile_visits: 2 };
  return Object.entries(metrics).reduce((sum, [key, value]) => sum + (weight[key] ?? 0) * value, 0) + (metrics.impressions ?? 0) / 100;
}

export type BestPost = { kind: string; said: string; channel: string; metrics: Record<string, number>; permalink: string | null };

// The brand's best recent posts, best first, with the words each carried.
export async function bestPosts(db: Db, brandId: string, count = BEST_SHOWN): Promise<BestPost[]> {
  const rows = await db
    .select({ kind: pieces.kind, caption: pieces.caption, pieceId: pieces.id, channel: deliveries.channel, metrics: deliveries.metrics, permalink: deliveries.permalink })
    .from(deliveries)
    .innerJoin(pieces, eq(pieces.id, deliveries.pieceId))
    .where(and(eq(deliveries.brandId, brandId), isNotNull(deliveries.metrics), gt(deliveries.createdAt, new Date(Date.now() - LOOKS_BACK_MS))))
    .orderBy(desc(deliveries.createdAt));
  const best = rows.flatMap((row) => (row.metrics ? [{ ...row, metrics: row.metrics, score: scoreOf(row.metrics) }] : [])).sort((a, b) => b.score - a.score).slice(0, count);
  if (best.length === 0) return [];
  const headlines = await db.select({ pieceId: looks.pieceId, spec: looks.spec }).from(looks).where(and(inArray(looks.pieceId, best.map((row) => row.pieceId)), eq(looks.isPicked, true)));
  return best.map((row) => ({ kind: row.kind, channel: row.channel, metrics: row.metrics, permalink: row.permalink, said: headlines.find((look) => look.pieceId === row.pieceId)?.spec.headline ?? row.caption.slice(0, 100) }));
}

// The same, in words the art director can lean on.
export async function whatWorked(db: Db, brandId: string): Promise<string[]> {
  return (await bestPosts(db, brandId)).map((post) => {
    const numbers = Object.entries(post.metrics).map(([key, value]) => `${value} ${key.replace(/_/g, " ")}`).join(", ");
    return `A ${post.kind.replace("_", " ")} on ${post.channel} saying "${post.said}" got ${numbers}.`;
  });
}
