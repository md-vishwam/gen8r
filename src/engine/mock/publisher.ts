import { CHANNELS } from "@/core/vocabulary";
import type { Publisher } from "../publisher";
import { getScenario, readyAt } from "./scenario";

// Pretends to post. The answer is written into the post key itself, so the
// pretend publisher keeps no state of its own.
const SETTLES_SECONDS = 100;

export const mockPublisher: Publisher = {
  postsVideo: true,
  connects: CHANNELS,
  postsTo: ["instagram", "facebook"],
  async link(_channel, brandName) {
    return { profileKey: null, handle: `@${brandName.toLowerCase().replace(/[^a-z0-9]+/g, "")}` };
  },
  async publish() {
    const answer = getScenario().publish === "rejected" ? "refused" : "live";
    return { postKey: `mock.${readyAt(SETTLES_SECONDS).getTime()}.${answer}` };
  },
  async check(postKey) {
    const [, settlesAt, answer] = postKey.split(".");
    if (Date.now() < Number(settlesAt)) return { state: "waiting", permalink: null };
    return answer === "refused" ? { state: "refused", permalink: null } : { state: "live", permalink: null };
  },
};
