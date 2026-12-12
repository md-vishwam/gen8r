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
  async check(postKey) {
    const [, settlesAt, answer] = postKey.split(".");
    if (Date.now() < Number(settlesAt)) return { state: "waiting", permalink: null };
    return answer === "refused" ? { state: "refused", permalink: null } : { state: "live", permalink: null };
  },
};
