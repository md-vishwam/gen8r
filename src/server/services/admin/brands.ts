import { type AnyColumn, and, count, countDistinct, desc, eq, gt, isNotNull, isNull, sql, sum } from "drizzle-orm";
import type { AdminBrandRecord, AdminBrandRow, AdminOverviewRecord, AdminPlanInput } from "@/core/admin";
import { getDb } from "@/core/db";
import { AppError } from "@/core/errors";
import { accounts, adminActions, aiCalls, brands, channels, deliveries, helpRequests, runs, stepEvents } from "@/core/schema";
import type { Channel } from "@/core/vocabulary";
import { noteAdminAction } from "../../adminLog";
import { listChannels } from "../channels";
import { listPieces, removeMark } from "../pieces";
import { brandSteps, funnel } from "../plan";
import { updateBrand } from "../brands";
import { costLines, dollars } from "./spend";
import { helpFor } from "./work";

const DAY_MS = 86_400_000;

function daysAgo(days: number): Date {
  return new Date(Date.now() - days * DAY_MS);
}

export async function overview(): Promise<AdminOverviewRecord> {
  const db = await getDb();
  const [all] = await db.select({ total: count(), kept: count(brands.accountId), paid: sum(sql<number>`case when ${brands.plan} = 'paid' then 1 else 0 end`) }).from(brands);
  const [sets] = await db.select({ total: count() }).from(runs).where(isNull(runs.failedAt));
  const [published] = await db.select({ total: count() }).from(deliveries).where(eq(deliveries.status, "confirmed"));
  const [failed] = await db.select({ total: count() }).from(deliveries).where(and(eq(deliveries.status, "rejected"), gt(deliveries.createdAt, daysAgo(7))));
  const [open] = await db.select({ total: count() }).from(helpRequests).where(isNull(helpRequests.answeredAt));
  const [week] = await db.select({ cost: sum(aiCalls.costUsd) }).from(aiCalls).where(gt(aiCalls.createdAt, daysAgo(7)));
  const [month] = await db.select({ cost: sum(aiCalls.costUsd) }).from(aiCalls).where(gt(aiCalls.createdAt, daysAgo(30)));
  return {
    brands: all.total,
    kept: all.kept,
    paid: Number(all.paid ?? 0),
    setsMade: sets.total,
    postsPublished: published.total,
    failedThisWeek: failed.total,
    openHelp: open.total,
    aiCostWeekUsd: dollars(week.cost),
    aiCostMonthUsd: dollars(month.cost),
    funnel: await funnel(),
  };
}

// One row per brand, most recently active first. Each count is one grouped
// query, so the list costs the same however many brands there are.
export async function brandRows(onlyBrandId?: string): Promise<AdminBrandRow[]> {
  const db = await getDb();
  const only = (column: AnyColumn) => (onlyBrandId ? eq(column, onlyBrandId) : undefined);
  const rows = await db
    .select({ id: brands.id, name: brands.name, category: brands.category, ownerEmail: accounts.email, plan: brands.plan, createdAt: brands.createdAt })
    .from(brands)
    .leftJoin(accounts, eq(accounts.id, brands.accountId))
    .where(onlyBrandId ? eq(brands.id, onlyBrandId) : undefined);
  const latest = await db
    .selectDistinctOn([stepEvents.brandId], { brandId: stepEvents.brandId, step: stepEvents.step, at: stepEvents.createdAt })
    .from(stepEvents)
    .where(only(stepEvents.brandId))
    .orderBy(stepEvents.brandId, desc(stepEvents.createdAt));
  const sets = await db.select({ brandId: runs.brandId, total: countDistinct(runs.id) }).from(runs).where(and(isNull(runs.failedAt), only(runs.brandId))).groupBy(runs.brandId);
  const posted = await db.select({ brandId: deliveries.brandId, total: count() }).from(deliveries).where(and(eq(deliveries.status, "confirmed"), only(deliveries.brandId))).groupBy(deliveries.brandId);
  const linked = await db.select({ brandId: channels.brandId, channel: channels.channel }).from(channels).where(only(channels.brandId));
  const help = await db.select({ brandId: helpRequests.brandId, total: count() }).from(helpRequests).where(and(isNull(helpRequests.answeredAt), only(helpRequests.brandId))).groupBy(helpRequests.brandId);
  const spend = await db
    .select({ brandId: aiCalls.brandId, cost: sum(aiCalls.costUsd) })
    .from(aiCalls)
    .where(and(isNotNull(aiCalls.brandId), gt(aiCalls.createdAt, daysAgo(30)), only(aiCalls.brandId)))
    .groupBy(aiCalls.brandId);
  const list = rows.map((row) => {
    const last = latest.find((step) => step.brandId === row.id);
    return {
      ...row,
      lastActiveAt: last?.at ?? null,
      lastStep: last?.step ?? null,
      sets: sets.find((item) => item.brandId === row.id)?.total ?? 0,
      published: posted.find((item) => item.brandId === row.id)?.total ?? 0,
      channels: [...new Set(linked.filter((item) => item.brandId === row.id).map((item) => item.channel))] as Channel[],
      openHelp: help.find((item) => item.brandId === row.id)?.total ?? 0,
      aiCostMonthUsd: dollars(spend.find((item) => item.brandId === row.id)?.cost),
    };
  });
  return list.sort((a, b) => (b.lastActiveAt ?? b.createdAt).getTime() - (a.lastActiveAt ?? a.createdAt).getTime());
}

export async function brandDetail(brandId: string): Promise<AdminBrandRecord> {
  const db = await getDb();
  const [row] = await brandRows(brandId);
  if (!row) throw new AppError("not_found", "No such brand");
  const [extra] = await db.select({ websiteUrl: brands.websiteUrl, oneLine: brands.oneLine, timeZone: brands.timeZone }).from(brands).where(eq(brands.id, brandId));
  const actions = await db
    .select({ id: adminActions.id, action: adminActions.action, email: accounts.email, createdAt: adminActions.createdAt })
    .from(adminActions)
    .innerJoin(accounts, eq(accounts.id, adminActions.accountId))
    .where(eq(adminActions.brandId, brandId))
    .orderBy(desc(adminActions.createdAt))
    .limit(50);
  return {
    brand: { ...row, ...extra },
    steps: await brandSteps(brandId),
    links: await listChannels(brandId),
    pieces: await listPieces(brandId),
    help: await helpFor(brandId),
    costs: await costLines(db, aiCalls.task, eq(aiCalls.brandId, brandId)),
    actions,
  };
}

// A plan given by Gen8r: paid removes the Gen8r mark, as paying does, but is
// not counted as the owner subscribing.
export async function setPlan(brandId: string, input: AdminPlanInput, adminAccountId: string): Promise<AdminBrandRecord> {
  await updateBrand(brandId, { plan: input.plan });
  if (input.plan === "paid") await removeMark(await getDb(), brandId);
  await noteAdminAction(adminAccountId, brandId, `plan:${input.plan}`);
  return brandDetail(brandId);
}
