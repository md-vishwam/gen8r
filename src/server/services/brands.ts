import { and, eq, isNull, notExists, sql } from "drizzle-orm";
import { after } from "next/server";
import type { AnswerInput, BrandRecord, CorrectInput, FollowUpsInput, StartRunInput } from "@/core/contracts";
import { type Db, getDb } from "@/core/db";
import { AppError } from "@/core/errors";
import { newId } from "@/core/ids";
import { brands, pieces, runs } from "@/core/schema";
import { engine } from "@/engine";
import { readyAt } from "@/engine/pace";
import { logStep } from "../steps";
import { fileUrl } from "../storage";

type BrandRow = typeof brands.$inferSelect;

// What the Learn screen counts down against before the answer is in.
const EXPECTED_SECONDS = 20;
// Shown until the real answer lands, never as an answer.
const WAITING_COLOURS = { primaryColor: "#1F2937", accentColor: "#9CA3AF" };

// The stop key stays on the server: it belongs in the owner's inbox only.
function view({ emailStopKey, ...row }: BrandRow): BrandRecord {
  void emailStopKey;
  const logoUrl = row.logoKey ? fileUrl(row.logoKey) : (row.profile?.logoUrl ?? null);
  return { ...row, logoUrl, isLearned: row.understoodAt !== null && row.learnedAt.getTime() <= Date.now() };
}

export async function loadBrand(brandId: string): Promise<BrandRow> {
  const db = await getDb();
  const [row] = await db.select().from(brands).where(eq(brands.id, brandId));
  if (!row) throw new AppError("not_found", "No such brand");
  return row;
}

// A lot is being made when it is claimed, has no posts yet and has not failed.
export async function getBrand(brandId: string): Promise<BrandRecord> {
  const db = await getDb();
  const row = await loadBrand(brandId);
  const posts = db.select({ id: pieces.id }).from(pieces).where(and(eq(pieces.brandId, runs.brandId), eq(pieces.runNumber, runs.runNumber)));
  const making = await db.select({ id: runs.id }).from(runs).where(and(eq(runs.brandId, brandId), isNull(runs.failedAt), notExists(posts))).limit(1);
  return { ...view(row), isMaking: making.length > 0 };
}

export async function startRun(input: StartRunInput, accountId: string | null): Promise<BrandRecord> {
  const db = await getDb();
  const websiteUrl = input.websiteUrl || null;
  const oneLine = input.oneLine || null;
  const [row] = await db
    .insert(brands)
    .values({
      id: newId("brand"),
      name: "Your business",
      category: "",
      websiteUrl,
      oneLine,
      understandingSource: websiteUrl ? "website" : "one_line",
      understood: [],
      ...WAITING_COLOURS,
      learnedAt: readyAt(EXPECTED_SECONDS),
      accountId,
    })
    .returning();
  await logStep(db, row.id, "run_started", { hasWebsite: Boolean(websiteUrl) });
  after(() => learn(db, row));
  return view(row);
}

// Reading a website takes longer than a request should, so the answer is
// written when it arrives. A quick tap the customer already made is kept.
async function learn(db: Db, placeholder: BrandRow): Promise<void> {
  try {
    const { value, takesSeconds } = await engine.understandBusiness({ websiteUrl: placeholder.websiteUrl, oneLine: placeholder.oneLine });
    const earliest = placeholder.createdAt.getTime() + takesSeconds * 1000;
    await db
      .update(brands)
      .set({
        name: value.name,
        category: value.category,
        understandingSource: value.source,
        understood: value.understood,
        profile: value.profile,
        followUps: value.followUps,
        primaryColor: value.primaryColor,
        accentColor: value.accentColor,
        audience: sql`coalesce(${brands.audience}, ${value.suggested.audience})`,
        nextAction: sql`coalesce(${brands.nextAction}, ${value.suggested.nextAction})`,
        voice: sql`coalesce(${brands.voice}, ${value.suggested.voice})`,
        learnedAt: new Date(Math.max(Date.now(), earliest)),
        understoodAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(brands.id, placeholder.id));
  } catch (error) {
    console.error(`[brands] could not record what was learned for ${placeholder.id}`, error);
    await db.update(brands).set({ understandingSource: "similar_businesses", learnedAt: new Date(), understoodAt: new Date() }).where(eq(brands.id, placeholder.id));
  }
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
  return view(await patchBrand(brandId, input));
}

// A correction is the owner's own word, so it is marked as given by them.
export async function correctUnderstood(brandId: string, input: CorrectInput): Promise<BrandRecord> {
  const db = await getDb();
  const current = await loadBrand(brandId);
  if (current.understoodAt === null) throw new AppError("not_ready", "Still learning the business");
  const others = current.understood.filter((item) => item.key !== input.key);
  const label = current.understood.find((item) => item.key === input.key)?.label ?? input.key;
  const understood = [...others, { key: input.key, label, value: input.value, basis: "given" as const }];
  const renamed = input.key === "name" ? { name: input.value } : input.key === "category" ? { category: input.value } : {};
  const row = await patchBrand(brandId, { understood, ...renamed });
  await logStep(db, brandId, "understanding_corrected", { key: input.key });
  return view(row);
}

export async function confirmUnderstanding(brandId: string): Promise<BrandRecord> {
  const db = await getDb();
  const current = view(await loadBrand(brandId));
  if (!current.isLearned) throw new AppError("not_ready", "Still learning the business");
  const row = await patchBrand(brandId, { isUnderstandingConfirmed: true });
  await logStep(db, brandId, "brand_learned", { source: current.understandingSource, questions: current.followUps.length });
  return view(row);
}

// The end of the questions step, answered or skipped: the second pass runs.
export async function answerFollowUps(brandId: string, input: FollowUpsInput): Promise<BrandRecord> {
  const db = await getDb();
  const current = await loadBrand(brandId);
  if (current.understoodAt === null) throw new AppError("not_ready", "Still learning the business");
  const given = new Map(input.answers.map((item) => [item.id, item.answer || null]));
  const followUps = current.followUps.map((item) => ({ ...item, answer: given.get(item.id) ?? null }));
  const row = await patchBrand(brandId, { followUps });
  await logStep(db, brandId, "follow_ups_answered", { answered: followUps.filter((item) => item.answer).length, asked: followUps.length });
  after(() => refine(db, brandId));
  return view(row);
}

// Runs in the background after sign-up moves on. A failed pass keeps the
// first read, which is already good enough to make content from.
async function refine(db: Db, brandId: string): Promise<void> {
  try {
    const brand = await loadBrand(brandId);
    const choices = { audience: brand.audience, nextAction: brand.nextAction, voice: brand.voice };
    const profile = await engine.refineBusiness({ websiteUrl: brand.websiteUrl, oneLine: brand.oneLine, understood: brand.understood, followUps: brand.followUps, choices, profile: brand.profile });
    if (profile) await db.update(brands).set({ profile, updatedAt: new Date() }).where(eq(brands.id, brandId));
  } catch (error) {
    console.error(`[brands] could not refine ${brandId}`, error);
  }
}

export async function updateBrand(brandId: string, patch: Partial<BrandRow>): Promise<BrandRecord> {
  return view(await patchBrand(brandId, patch));
}
