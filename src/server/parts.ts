import { publisher } from "@/engine";
import { mockPublisher } from "@/engine/mock/publisher";
import { reelRunner } from "./reels";

// Which parts are real right now, so the dev panel can say so.
export function partsInUse(): Record<string, string> {
  let reels: string;
  try {
    reels = reelRunner()?.name ?? "pretend";
  } catch (error) {
    reels = `misconfigured: ${(error as Error).message}`;
  }
  return {
    "Reading the business": process.env.OPENROUTER_API_KEY ? "real (OpenRouter)" : "stand-in",
    "Photo checks, captions, looks, reel wording": process.env.OPENROUTER_API_KEY ? "real (OpenRouter)" : "stand-in",
    "Reel videos": reels === "cloud_run" ? "real (Cloud Run)" : reels === "local" ? "real (ffmpeg on this machine)" : reels,
    Posting: publisher() === mockPublisher ? "stand-in" : "real (Postproxy)",
  };
}
