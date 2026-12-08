import { createHash } from "node:crypto";
import { and, desc, eq, isNull, lt, or } from "drizzle-orm";
import { after } from "next/server";
import { getDb, type Db } from "@/core/db";
import { AppError } from "@/core/errors";
import { newId } from "@/core/ids";
import { brands, pieces, renders } from "@/core/schema";
import { renderReelCaption, renderReelEndCard, renderReelPhoto } from "@/engine/render/render";
import { reelRunner, runnerNamed } from "../reels";
import { MOTIONS, videoKeyOf, type Runner } from "../reels/runner";
import { getFile, putFile } from "../storage";
import { loadBrand } from "./brands";
import { endCardLine, photoBytes } from "./images";

type PieceRow = typeof pieces.$inferSelect;
type BrandRow = typeof brands.$inferSelect;
type RenderRow = typeof renders.$inferSelect;
// "Updating" means an earlier video exists that does not match the reel,
// such as a reel whose Gen8r mark has come off.
export type VideoView = { videoStatus: "none" | "rendering" | "ready" | "failed"; videoUrl: string | null; videoReadyAt: Date | null; isVideoUpdate: boolean };

// Bump when the reel's look changes, so existing videos are made again.
const LOOK_VERSION = 1;
const ATTEMPTS = 2;
const CHECK_EVERY_MS = 3000;
const GIVE_UP_AFTER_MS = 20 * 60 * 1000;
const DEFAULT_WAIT_SECONDS = 60;

function inputKeyOf(piece: PieceRow, brand: BrandRow): string {
  const inputs = [LOOK_VERSION, piece.storyboard, piece.hasGen8rMark, brand.name, brand.primaryColor, endCardLine(brand)];
  return createHash("sha1").update(JSON.stringify(inputs)).digest("hex");
}

async function launch(db: Db, runner: Runner, render: RenderRow, piece: PieceRow, brand: BrandRow): Promise<void> {
  try {
    const scenes = await Promise.all(
      (piece.storyboard ?? []).map(async (frame, index) => ({
        photo: await renderReelPhoto((await photoBytes(frame.photoId)).bytes),
        overlay: renderReelCaption(frame.line),
        seconds: frame.seconds,
        motion: MOTIONS[index % MOTIONS.length],
      })),
    );
    const end = renderReelEndCard(brand.name, endCardLine(brand), brand.primaryColor, piece.hasGen8rMark);
    await runner.start({ renderId: render.id, brandId: brand.id, scenes, end });
  } catch (error) {
    console.error(`[reels] could not start render ${render.id}`, error);
    await runner.forget(render).catch(() => undefined);
    await db.update(renders).set({ state: "failed", failReason: "could not start", finishedAt: new Date() }).where(eq(renders.id, render.id));
  }
}

async function begin(db: Db, runner: Runner, piece: PieceRow, brand: BrandRow, inputKey: string): Promise<void> {
  const [render] = await db
    .insert(renders)
    .values({ id: newId("render"), brandId: piece.brandId, pieceId: piece.id, inputKey, runner: runner.name })
    .onConflictDoNothing()
    .returning();
  if (render) after(() => launch(db, runner, render, piece, brand));
}

// Only one reader at a time asks the runner, and no more often than this.
async function follow(db: Db, render: RenderRow): Promise<void> {
  const now = new Date();
  const [claimed] = await db
    .update(renders)
    .set({ checkedAt: now })
    .where(and(eq(renders.id, render.id), eq(renders.state, "rendering"), or(isNull(renders.checkedAt), lt(renders.checkedAt, new Date(now.getTime() - CHECK_EVERY_MS)))))
    .returning({ id: renders.id });
  if (!claimed) return;

  const runner = runnerNamed(render.runner);
  const outcome = runner
    ? await runner.check(render).catch((error) => {
        console.error(`[reels] could not check render ${render.id}`, error);
        return null;
      })
    : null;
  const finish = (fields: Partial<RenderRow>) => db.update(renders).set({ ...fields, finishedAt: now }).where(eq(renders.id, render.id));
  if (!outcome) {
    if (now.getTime() - render.createdAt.getTime() > GIVE_UP_AFTER_MS) await finish({ state: "failed", failReason: "took too long" });
    return;
  }
  if (outcome.state === "failed") {
    console.error(`[reels] render ${render.id} failed: ${outcome.reason}`);
    await finish({ state: "failed", failReason: outcome.reason.slice(0, 300) });
  } else {
    const videoKey = videoKeyOf(render);
    if (outcome.video) await putFile(videoKey, outcome.video);
    await finish({ state: "done", videoKey, encodeSeconds: outcome.encodeSeconds });
  }
  await runner?.forget(render).catch(() => undefined);
}

// Starts a reel's video when none matches what it is made from, and follows one
// under way. Runs as the screens read pieces, like settling a publish.
export async function settleReel(db: Db, piece: PieceRow): Promise<void> {
  if (piece.kind !== "reel" || !piece.storyboard?.length) return;
  const runner = reelRunner();
  if (!runner) return;
  const brand = await loadBrand(piece.brandId);
  const inputKey = inputKeyOf(piece, brand);
  const attempts = await db.select().from(renders).where(and(eq(renders.pieceId, piece.id), eq(renders.inputKey, inputKey)));
  const live = attempts.find((attempt) => attempt.state !== "failed");
  if (live?.state === "rendering") await follow(db, live);
  else if (!live && attempts.length < ATTEMPTS) await begin(db, runner, piece, brand, inputKey);
}

// What the screen shows for a reel's video, from its newest attempt. With no
// runner and no attempts, the pretend countdown on the piece still applies.
export function videoView(row: PieceRow, attempts: RenderRow[], now: number): VideoView {
  if (row.kind !== "reel") return { videoStatus: "none", videoUrl: null, videoReadyAt: row.videoReadyAt, isVideoUpdate: false };
  const runner = reelRunner();
  const latest = attempts[0];
  const isVideoUpdate = attempts.some((attempt) => attempt.state === "done" && attempt.inputKey !== latest?.inputKey);
  if (!latest && !runner) return { videoStatus: row.videoReadyAt && row.videoReadyAt.getTime() <= now ? "ready" : "rendering", videoUrl: null, videoReadyAt: row.videoReadyAt, isVideoUpdate: false };
  const wait = (runner?.estimateSeconds ?? DEFAULT_WAIT_SECONDS) * 1000;
  if (!latest) return { videoStatus: "rendering", videoUrl: null, videoReadyAt: new Date(now + wait), isVideoUpdate };
  if (latest.state === "done") return { videoStatus: "ready", videoUrl: `/api/v1/pieces/${row.id}/video?v=${latest.id}`, videoReadyAt: latest.finishedAt, isVideoUpdate: false };
  const retrying = latest.state === "failed" && runner && attempts.filter((attempt) => attempt.inputKey === latest.inputKey).length < ATTEMPTS;
  if (latest.state === "failed" && !retrying) return { videoStatus: "failed", videoUrl: null, videoReadyAt: null, isVideoUpdate: false };
  return { videoStatus: "rendering", videoUrl: null, videoReadyAt: new Date(Math.max(latest.createdAt.getTime() + wait, now + 5000)), isVideoUpdate };
}

// The video an address names. Addresses carry the render's id, so a cached
// copy of an older video is never served under a newer one's address.
export async function reelVideo(pieceId: string, renderId: string | null): Promise<Buffer> {
  const db = await getDb();
  const named = renderId ? eq(renders.id, renderId) : undefined;
  const [done] = await db.select().from(renders).where(and(eq(renders.pieceId, pieceId), eq(renders.state, "done"), named)).orderBy(desc(renders.createdAt)).limit(1);
  const bytes = done?.videoKey ? await getFile(done.videoKey) : null;
  if (!bytes) throw new AppError("not_found", "This reel has no video yet");
  return bytes;
}
