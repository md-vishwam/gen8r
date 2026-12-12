import { OWN_PROFILE } from "@/core/destinations";
import type { Channel } from "@/core/vocabulary";
import type { Placement, Publisher } from "../publisher";
import { getScenario, readyAt } from "./scenario";

// Pretends to post. The answer is written into the post key itself, so the
// pretend publisher keeps no state of its own. Linking pretends the owner
// signed in on the platform and came straight back.
const SETTLES_SECONDS = 100;

const POSTS_TO: readonly Channel[] = ["instagram", "facebook", "linkedin", "tiktok", "youtube", "pinterest", "google_business"];

const PLACEMENTS: Partial<Record<Channel, Placement[]>> = {
  facebook: [
    { key: "page-main", name: "Your business Page" },
    { key: "page-second", name: "Your second Page" },
  ],
  linkedin: [
    { key: OWN_PROFILE, name: "Your own profile" },
    { key: "org-company", name: "Your company page" },
  ],
  pinterest: [
    { key: "board-ideas", name: "Ideas" },
    { key: "board-work", name: "Our work" },
  ],
  google_business: [{ key: "accounts/1/locations/1", name: "Your shop on Google" }],
};

export const mockPublisher: Publisher = {
  postsVideo: true,
  connects: POSTS_TO,
  postsTo: POSTS_TO,
  async startLink({ returnUrl }) {
    return { groupKey: "pretend-group", state: "redirect", url: returnUrl };
  },
  async finishLink({ channel, brandName }) {
    return { profileKey: `pretend-${channel}`, handle: `@${brandName.toLowerCase().replace(/[^a-z0-9]+/g, "")}` };
  },
  async placements({ channel }) {
    return PLACEMENTS[channel] ?? [];
  },
  async publish() {
    const answer = getScenario().publish === "rejected" ? "refused" : "live";
    return { postKey: `mock.${readyAt(SETTLES_SECONDS).getTime()}.${answer}` };
  },
  // Pretend numbers that grow for a day after a post goes live, the same
  // every time they are read, shaped like Instagram's.
  async results(postKeys) {
    const found = new Map<string, Record<string, number>>();
    for (const key of postKeys) {
      const [, settlesAt, answer] = key.split(".");
      const hours = (Date.now() - Number(settlesAt)) / 3_600_000;
      if (answer !== "live" || !(hours > 0)) continue;
      const grown = Math.min(0.15 + hours / 24, 1);
      const seed = [...key].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % 40;
      found.set(key, { impressions: Math.round((300 + seed * 20) * grown), likes: Math.round((12 + seed) * grown), comments: Math.round((seed % 7) * grown), saved: Math.round((seed % 5) * grown) });
    }
    return found;
  },

  async check(postKey) {
    const [, settlesAt, answer] = postKey.split(".");
    if (Date.now() < Number(settlesAt)) return { state: "waiting", permalink: null };
    return answer === "refused" ? { state: "refused", permalink: null } : { state: "live", permalink: null };
  },
};
