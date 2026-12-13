import { type SQL, count, sql, sum } from "drizzle-orm";
import type { CostLine } from "@/core/admin";
import type { Db } from "@/core/db";
import { aiCalls } from "@/core/schema";

// Provider prices come in fractions of a cent; reports keep four places.
export function dollars(value: string | number | null | undefined): number {
  return Math.round(Number(value ?? 0) * 10_000) / 10_000;
}

export async function costLines(db: Db, column: typeof aiCalls.task | typeof aiCalls.model, where?: SQL): Promise<CostLine[]> {
  const rows = await db
    .select({ key: column, calls: count(), tokens: sum(sql<number>`${aiCalls.promptTokens} + ${aiCalls.completionTokens}`), cost: sum(aiCalls.costUsd) })
    .from(aiCalls)
    .where(where)
    .groupBy(column);
  return rows.map((row) => ({ key: row.key, label: row.key, calls: row.calls, tokens: Number(row.tokens ?? 0), costUsd: dollars(row.cost) })).sort((a, b) => b.costUsd - a.costUsd);
}
