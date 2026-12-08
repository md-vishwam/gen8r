import { spawn, spawnSync } from "node:child_process";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { specFor, type RenderOutcome, type Runner } from "./runner";

// Renders on this machine with the same worker script a Cloud Run job runs.
// For laptops: a small production box should never be the one running ffmpeg.

const WORKER = join(process.cwd(), "workers", "reel", "render.mjs");

function dirOf(renderId: string): string {
  return join(process.cwd(), ".data", "reels", renderId);
}

let ffmpegFound: boolean | undefined;

export function hasFfmpeg(): boolean {
  ffmpegFound ??= spawnSync("ffmpeg", ["-version"], { stdio: "ignore" }).status === 0;
  return ffmpegFound;
}

export const localRunner: Runner = {
  name: "local",
  estimateSeconds: 60,

  async start(job) {
    const dir = dirOf(job.renderId);
    await mkdir(dir, { recursive: true });
    const at = (name: string) => join(dir, name);
    await Promise.all([
      ...job.scenes.flatMap((scene, index) => [writeFile(at(`photo-${index}.jpg`), scene.photo), writeFile(at(`overlay-${index}.png`), scene.overlay)]),
      writeFile(at("end.png"), job.end),
    ]);
    const spec = specFor(job, {
      photo: (index) => at(`photo-${index}.jpg`),
      overlay: (index) => at(`overlay-${index}.png`),
      end: at("end.png"),
      output: at("reel.mp4"),
      status: at("status.json"),
    });
    await writeFile(at("spec.json"), JSON.stringify(spec));
    // Detached, so a reload of the dev server does not stop a render half way.
    spawn(process.execPath, [WORKER, at("spec.json")], { detached: true, stdio: "ignore" }).unref();
  },

  async check(renderId): Promise<RenderOutcome | null> {
    const dir = dirOf(renderId);
    const status = await readFile(join(dir, "status.json"), "utf8").catch(() => null);
    if (!status) return null;
    const report = JSON.parse(status) as { state: string; reason?: string; encodeSeconds?: number };
    if (report.state !== "done") return { state: "failed", reason: report.reason ?? "The worker gave no reason" };
    return { state: "done", video: await readFile(join(dir, "reel.mp4")), encodeSeconds: report.encodeSeconds ?? null };
  },

  async forget(renderId) {
    await rm(dirOf(renderId), { recursive: true, force: true });
  },
};
