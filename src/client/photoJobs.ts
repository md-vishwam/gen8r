import type { Photo } from "@/core/contracts";
import { ApiError } from "./api";

// Sending photos one at a time, shared by every screen that takes them. Each
// photo gets its verdict as it lands, and every failure is counted under a
// reason the screen can explain.

export type PhotoJob = { run: () => Promise<Photo>; preview: string };
export type PhotoFailures = { unreadable: number; tooLarge: number; tooMany: number; notSent: number };

export const NO_FAILURES: PhotoFailures = { unreadable: 0, tooLarge: 0, tooMany: 0, notSent: 0 };

function reasonFor(error: unknown): keyof PhotoFailures {
  if (error instanceof ApiError && error.code === "unreadable_photo") return "unreadable";
  if (error instanceof ApiError && error.code === "too_large") return "tooLarge";
  if (error instanceof ApiError && error.code === "too_many_photos") return "tooMany";
  return "notSent";
}

// The batch stops when its time is spent, so a slow connection cannot hold a
// screen for minutes. `stoppedAt` is how many were done by then.
export async function checkInTurn(jobs: PhotoJob[], already: Photo[], budgetMs: number, onProgress: (photos: Photo[], remaining: PhotoJob[]) => void) {
  const started = Date.now();
  const failures = { ...NO_FAILURES };
  let photos = already;
  for (const [index, job] of jobs.entries()) {
    if (Date.now() - started > budgetMs) return { photos, stoppedAt: index, failures };
    try {
      photos = [...photos, await job.run()];
    } catch (error) {
      failures[reasonFor(error)] += 1;
    }
    onProgress(photos, jobs.slice(index + 1));
  }
  return { photos, stoppedAt: null, failures };
}
