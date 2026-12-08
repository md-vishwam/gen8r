import { cloudRunJob, cloudRunRunner } from "./cloudRun";
import { hasFfmpeg, localRunner } from "./local";
import type { Runner } from "./runner";

// The one place that chooses where reels are rendered. No runner means the
// pretend countdown: the storyboard is real, the video is not made.
// REEL_RUNNER picks one outright. Left out: Cloud Run when a job is named,
// else ffmpeg on a laptop, and a pretend countdown in production.
export function reelRunner(): Runner | null {
  const chosen = process.env.REEL_RUNNER;
  if (chosen === "pretend") return null;
  if (chosen === "local") return localRunner;
  if (chosen === "cloud_run") return cloudRunJob() ? cloudRunRunner : missingJob();
  if (chosen) throw new Error(`REEL_RUNNER must be cloud_run, local or pretend, not ${chosen}`);
  if (cloudRunJob()) return cloudRunRunner;
  if (process.env.NODE_ENV === "production") return null;
  return hasFfmpeg() ? localRunner : null;
}

function missingJob(): never {
  throw new Error("REEL_RUNNER is cloud_run but CLOUD_RUN_JOB is not set");
}

export function runnerNamed(name: string): Runner | null {
  return [localRunner, cloudRunRunner].find((runner) => runner.name === name) ?? null;
}

export type { Runner } from "./runner";
