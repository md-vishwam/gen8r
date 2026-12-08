import { publisher } from "@/engine";
import { mockPublisher } from "@/engine/mock/publisher";
import { reelRunner } from "./reels";

// Which parts are real right now, so the dev panel can say so. Content
// (captions, looks, reel wording) has no real engine yet.
export function partsInUse(): Record<string, string> {
  let reels: string;
  try {
    reels = reelRunner()?.name ?? "pretend";
  } catch (error) {
    reels = `misconfigured: ${(error as Error).message}`;
  }
  return {
    "Reading the business": process.env.OPENROUTER_API_KEY ? "real (OpenRouter)" : "stand-in",
    "Captions, looks, reel wording": "stand-in",
    "Reel videos": reels === "cloud_run" ? "real (Cloud Run)" : reels === "local" ? "real (ffmpeg on this machine)" : reels,
    Posting: publisher() === mockPublisher ? "stand-in" : "real (Postproxy)",
  };
}
