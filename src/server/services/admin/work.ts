import { and, asc, count, desc, eq, gt, isNotNull, isNull, sql, sum } from "drizzle-orm";
import type { AdminCostsRecord, AdminDeliveriesRecord, AdminHelpRecord } from "@/core/admin";
import { type Db, getDb } from "@/core/db";
import { AppError } from "@/core/errors";
import { accounts, aiCalls, brands, deliveries, helpRequests, pieces } from "@/core/schema";
import { noteAdminAction } from "../../adminLog";
import { mediaFor } from "../media";
import { getPiece } from "../pieces";
import { sendPiece } from "../publishing";
import { costLines, dollars } from "./spend";

const DAY_MS = 86_400_000;
// Days in the cost report are Sydney days, where Gen8r is run from.
const REPORT_TIME_ZONE = "Australia/Sydney";
const SHOWN = { due: 50, recent: 100, brands: 20 };

// Posts set to go out next, and every recent hand-off with how it ended. A
// refused one can be sent again only while its post is still marked as failed.
export async function deliveriesBoard(): Promise<AdminDeliveriesRecord> {
  const db = await getDb();
  const due = await db
    .select({ pieceId: pieces.id, brandId: pieces.brandId, brandName: brands.name, kind: pieces.kind, goesOutAt: pieces.goesOutAt })
    .from(pieces)
    .innerJoin(brands, eq(brands.id, pieces.brandId))
    .where(and(eq(pieces.status, "approved"), isNotNull(pieces.goesOutAt)))
    .orderBy(asc(pieces.goesOutAt))
    .limit(SHOWN.due);
  const recent = await db
    .select({
      id: deliveries.id,
      brandId: deliveries.brandId,
      brandName: brands.name,
      pieceId: deliveries.pieceId,
      kind: pieces.kind,
      pieceStatus: pieces.status,
      channel: deliveries.channel,
      status: deliveries.status,
      rejectReason: deliveries.rejectReason,
      permalink: deliveries.permalink,
      createdAt: deliveries.createdAt,
    })
    .from(deliveries)
    .innerJoin(brands, eq(brands.id, deliveries.brandId))
    .innerJoin(pieces, eq(pieces.id, deliveries.pieceId))
    .orderBy(desc(deliveries.createdAt))
    .limit(SHOWN.recent);
  return {
    due: due.flatMap((row) => (row.goesOutAt ? [{ ...row, goesOutAt: row.goesOutAt }] : [])),
    recent: recent.map(({ pieceStatus, ...row }) => ({ ...row, canRetry: row.status === "rejected" && pieceStatus === "publish_failed" })),
  };
}

export async function retryDelivery(deliveryId: string, adminAccountId: string): Promise<AdminDeliveriesRecord> {
  const db = await getDb();
  const [delivery] = await db.select().from(deliveries).where(eq(deliveries.id, deliveryId));
  if (!delivery) throw new AppError("not_found", "No such delivery");
  if (delivery.status !== "rejected") throw new AppError("invalid_input", "Only a refused post can be sent again");
  const { sent } = await sendPiece(delivery.pieceId, [delivery.channel], getPiece, mediaFor);
  if (!sent) throw new AppError("already_posted", "This post is no longer waiting to be sent again");
  await noteAdminAction(adminAccountId, delivery.brandId, `retry:${delivery.channel}`);
  return deliveriesBoard();
}

function helpQuery(db: Db) {
  return db
    .select({
      id: helpRequests.id,
      brandId: helpRequests.brandId,
      brandName: brands.name,
      ownerEmail: accounts.email,
      note: helpRequests.note,
      isCallRequested: helpRequests.isCallRequested,
      createdAt: helpRequests.createdAt,
      answeredAt: helpRequests.answeredAt,
    })
    .from(helpRequests)
    .innerJoin(brands, eq(brands.id, helpRequests.brandId))
    .leftJoin(accounts, eq(accounts.id, brands.accountId));
}

// Open requests first, newest first within each.
export async function helpBoard(): Promise<AdminHelpRecord[]> {
  const db = await getDb();
  return helpQuery(db).orderBy(sql`${helpRequests.answeredAt} is not null`, desc(helpRequests.createdAt));
}

export async function helpFor(brandId: string): Promise<AdminHelpRecord[]> {
  const db = await getDb();
  return helpQuery(db).where(eq(helpRequests.brandId, brandId)).orderBy(desc(helpRequests.createdAt));
}

export async function markHelpDone(helpRequestId: string, adminAccountId: string): Promise<AdminHelpRecord[]> {
  const db = await getDb();
  const [done] = await db.update(helpRequests).set({ answeredAt: new Date() }).where(and(eq(helpRequests.id, helpRequestId), isNull(helpRequests.answeredAt))).returning({ brandId: helpRequests.brandId });
  if (done) await noteAdminAction(adminAccountId, done.brandId, "help:done");
  return helpBoard();
}

// The last 30 days of AI spend, by day and by what it went on.
export async function costs(): Promise<AdminCostsRecord> {
  const db = await getDb();
  const since = gt(aiCalls.createdAt, new Date(Date.now() - 30 * DAY_MS));
  // Written into the query rather than passed, so the grouping and the column
  // are the same expression; the zone is a constant, never user input.
  const day = sql<string>`to_char(${aiCalls.createdAt} at time zone ${sql.raw(`'${REPORT_TIME_ZONE}'`)}, 'YYYY-MM-DD')`;
  const byDay = await db.select({ day, cost: sum(aiCalls.costUsd) }).from(aiCalls).where(since).groupBy(day).orderBy(day);
  const brandRows = await db
    .select({ brandId: aiCalls.brandId, name: brands.name, calls: count(), tokens: sum(sql<number>`${aiCalls.promptTokens} + ${aiCalls.completionTokens}`), cost: sum(aiCalls.costUsd) })
    .from(aiCalls)
    .leftJoin(brands, eq(brands.id, aiCalls.brandId))
    .where(since)
    .groupBy(aiCalls.brandId, brands.name);
  const byBrand = brandRows
    .map((row) => ({ key: row.brandId ?? "", label: row.name ?? "", calls: row.calls, tokens: Number(row.tokens ?? 0), costUsd: dollars(row.cost) }))
    .sort((a, b) => b.costUsd - a.costUsd)
    .slice(0, SHOWN.brands);
  const byTask = await costLines(db, aiCalls.task, since);
  return {
    monthUsd: dollars(byTask.reduce((total, line) => total + line.costUsd, 0)),
    byDay: byDay.map((row) => ({ day: row.day, costUsd: dollars(row.cost) })),
    byBrand,
    byTask,
    byModel: await costLines(db, aiCalls.model, since),
  };
}
