import { hasFfmpeg, localRunner } from "./local";
import type { Runner } from "./runner";

// The one place that chooses where reels are rendered. No runner means the
// pretend countdown: the storyboard is real, the video is not made.
// REEL_RUNNER picks one outright; left out, a laptop with ffmpeg renders
// locally and a production copy pretends, so a small box never runs ffmpeg.
export function reelRunner(): Runner | null {
  const chosen = process.env.REEL_RUNNER;
  if (chosen === "pretend") return null;
  if (chosen === "local") return localRunner;
  if (chosen) throw new Error(`REEL_RUNNER must be local or pretend, not ${chosen}`);
  if (process.env.NODE_ENV === "production") return null;
  return hasFfmpeg() ? localRunner : null;
}

export function runnerNamed(name: string): Runner | null {
  return name === localRunner.name ? localRunner : null;
}

export type { Runner } from "./runner";
