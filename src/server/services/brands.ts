import { eq } from "drizzle-orm";
import type { AnswerInput, BrandRecord, StartRunInput } from "@/core/contracts";
import { getDb } from "@/core/db";
import { AppError } from "@/core/errors";
import { newId } from "@/core/ids";
import { brands } from "@/core/schema";
import { engine } from "@/engine";
import { readyAt } from "@/engine/pace";
import { logStep } from "../steps";

type BrandRow = typeof brands.$inferSelect;

function view(row: BrandRow): BrandRecord {
  return { ...row, isLearned: row.learnedAt.getTime() <= Date.now() };
}

export async function loadBrand(brandId: string): Promise<BrandRow> {
  const db = await getDb();
  const [row] = await db.select().from(brands).where(eq(brands.id, brandId));
  if (!row) throw new AppError("not_found", "No such brand");
  return row;
}

export async function getBrand(brandId: string): Promise<BrandRecord> {
  return view(await loadBrand(brandId));
}

export async function startRun(input: StartRunInput): Promise<BrandRecord> {
  const db = await getDb();
  const websiteUrl = input.websiteUrl || null;
  const oneLine = input.oneLine || null;
  const { value, takesSeconds } = await engine.understandBusiness({ websiteUrl, oneLine });
  const [row] = await db
    .insert(brands)
    .values({
      id: newId("brand"),
      name: value.name,
      category: value.category,
      websiteUrl,
      oneLine,
      understandingSource: value.source,
      understood: value.understood,
      primaryColor: value.primaryColor,
      accentColor: value.accentColor,
      learnedAt: readyAt(takesSeconds),
    })
    .returning();
  await logStep(db, row.id, "run_started", { source: value.source });
  return view(row);
}

async function patchBrand(brandId: string, patch: Partial<BrandRow>): Promise<BrandRow> {
  const db = await getDb();
  const [row] = await db
    .update(brands)
    .set({ ...patch, updatedAt: new Date() })
    .where(eq(brands.id, brandId))
    .returning();
  if (!row) throw new AppError("not_found", "No such brand");
  return row;
}

export async function answer(brandId: string, input: AnswerInput): Promise<BrandRecord> {
  const current = await loadBrand(brandId);
  const understood = input.name
    ? current.understood.map((item) => (item.key === "name" ? { ...item, value: input.name ?? item.value, basis: "found" as const } : item))
    : current.understood;
  return view(await patchBrand(brandId, { ...input, understood }));
}

export async function confirmUnderstanding(brandId: string, offers?: string): Promise<BrandRecord> {
  const db = await getDb();
  const current = await loadBrand(brandId);
  if (current.learnedAt.getTime() > Date.now()) throw new AppError("not_ready", "Still learning the business");
  const understood = offers
    ? current.understood.map((item) => (item.key === "offers" ? { ...item, value: offers, basis: "found" as const } : item))
    : current.understood;
  const row = await patchBrand(brandId, { understood, isUnderstandingConfirmed: true });
  await logStep(db, brandId, "brand_learned", { corrected: Boolean(offers) });
  return view(row);
}

export async function createAccount(brandId: string, accountEmail: string): Promise<BrandRecord> {
  const db = await getDb();
  const row = await patchBrand(brandId, { accountEmail });
  await logStep(db, brandId, "account_created");
  return view(row);
}

export async function updateBrand(brandId: string, patch: Partial<BrandRow>): Promise<BrandRecord> {
  return view(await patchBrand(brandId, patch));
}
