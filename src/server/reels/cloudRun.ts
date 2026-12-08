import { getFile, putFile, removeFolder, signedLink } from "../storage";
import { googleAccess } from "./google";
import { specFor, videoKeyOf, type RenderOutcome, type RenderRef, type Runner } from "./runner";

// Renders on a Cloud Run job running workers/reel. The pictures go to R2, and
// the job gets one setting: a short-lived link to its spec, which holds
// short-lived links to everything else. The job never holds a key, and nothing
// has to reach the app, so a laptop can use it too.

const JOB_NAME = /^projects\/[^/]+\/locations\/[^/]+\/jobs\/[^/]+$/;
const DEFAULT_BASE = "https://run.googleapis.com";
// Long enough for a cold start, a queue and a slow render.
const LINK_SECONDS = 2 * 60 * 60;
const WAIT_MS = 30_000;

export function cloudRunJob(): string | null {
  const job = process.env.CLOUD_RUN_JOB?.trim();
  if (!job) return null;
  if (!JOB_NAME.test(job)) throw new Error("CLOUD_RUN_JOB should look like projects/<project>/locations/<region>/jobs/<job>");
  return job;
}

// A render's inputs share one folder, removed once the video is made or fails.
const inputFolder = (render: RenderRef) => `reel-inputs/${render.id}/`;
const inputKey = (render: RenderRef, name: string) => `${inputFolder(render)}${name}`;

async function runJob(specUrl: string): Promise<void> {
  const job = cloudRunJob();
  if (!job) throw new Error("CLOUD_RUN_JOB is not set");
  const base = (process.env.CLOUD_RUN_BASE_URL || DEFAULT_BASE).replace(/\/+$/, "");
  const { headers } = await googleAccess();
  const body = { overrides: { containerOverrides: [{ env: [{ name: "SPEC_URL", value: specUrl }] }] } };
  const response = await fetch(`${base}/v2/${job}:run`, {
    method: "POST",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(WAIT_MS),
  });
  if (!response.ok) throw new Error(`Cloud Run would not start the job: ${response.status} ${(await response.text().catch(() => "")).slice(0, 300)}`);
}

export const cloudRunRunner: Runner = {
  name: "cloud_run",
  estimateSeconds: 90,

  async start(job) {
    const render = { id: job.renderId, brandId: job.brandId };
    const files = [...job.scenes.flatMap((scene, index) => [[`photo-${index}.jpg`, scene.photo] as const, [`overlay-${index}.png`, scene.overlay] as const]), ["end.png", job.end] as const];
    await Promise.all(files.map(([name, bytes]) => putFile(inputKey(render, name), bytes)));
    const read = (name: string) => signedLink(inputKey(render, name), "GET", LINK_SECONDS);
    const photos = await Promise.all(job.scenes.map((_, index) => read(`photo-${index}.jpg`)));
    const overlays = await Promise.all(job.scenes.map((_, index) => read(`overlay-${index}.png`)));
    const spec = specFor(job, {
      photo: (index) => photos[index],
      overlay: (index) => overlays[index],
      end: await read("end.png"),
      output: await signedLink(videoKeyOf(render), "PUT", LINK_SECONDS),
      status: await signedLink(inputKey(render, "status.json"), "PUT", LINK_SECONDS),
    });
    await putFile(inputKey(render, "spec.json"), Buffer.from(JSON.stringify(spec)));
    await runJob(await read("spec.json"));
  },

  async check(render): Promise<RenderOutcome | null> {
    const status = await getFile(inputKey(render, "status.json"));
    if (!status) return null;
    const report = JSON.parse(status.toString("utf8")) as { state: string; reason?: string; encodeSeconds?: number };
    if (report.state !== "done") return { state: "failed", reason: report.reason ?? "The worker gave no reason" };
    return { state: "done", video: null, encodeSeconds: report.encodeSeconds ?? null };
  },

  async forget(render) {
    await removeFolder(inputFolder(render));
  },
};
