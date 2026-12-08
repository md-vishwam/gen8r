import { REEL_CANVAS } from "@/core/lookSvg";
import type { RenderRunner } from "@/core/vocabulary";

// Somewhere a reel's video gets made. start hands the job over and returns at
// once; check answers null until the job has finished, one way or the other.

export const REEL_FORMAT = { ...REEL_CANVAS, fps: 30, crossfade: 0.4, endSeconds: 2.5 } as const;
export const MOTIONS = ["in", "left", "out", "right"] as const;
export type Motion = (typeof MOTIONS)[number];

export type RenderJob = {
  renderId: string;
  brandId: string;
  scenes: { photo: Buffer; overlay: Buffer; seconds: number; motion: Motion }[];
  end: Buffer;
};

export type RenderOutcome = { state: "done"; video: Buffer | null; encodeSeconds: number | null } | { state: "failed"; reason: string };

export type RenderRef = { id: string; brandId: string };

export interface Runner {
  readonly name: RenderRunner;
  // Shown to the customer as the wait, so err long.
  readonly estimateSeconds: number;
  start(job: RenderJob): Promise<void>;
  check(render: RenderRef): Promise<RenderOutcome | null>;
  forget(render: RenderRef): Promise<void>;
}

// Where a finished video lives, whichever runner made it.
export function videoKeyOf(render: RenderRef): string {
  return `brands/${render.brandId}/reels/${render.id}.mp4`;
}

type Where = { photo: (index: number) => string; overlay: (index: number) => string; end: string; output: string; status: string };

// The worker's instructions. Every location is a path or a short-lived link.
export function specFor(job: RenderJob, where: Where) {
  return {
    width: REEL_FORMAT.width,
    height: REEL_FORMAT.height,
    fps: REEL_FORMAT.fps,
    crossfade: REEL_FORMAT.crossfade,
    scenes: job.scenes.map((scene, index) => ({ photo: where.photo(index), overlay: where.overlay(index), seconds: scene.seconds, motion: scene.motion })),
    end: { image: where.end, seconds: REEL_FORMAT.endSeconds },
    output: where.output,
    status: where.status,
  };
}
