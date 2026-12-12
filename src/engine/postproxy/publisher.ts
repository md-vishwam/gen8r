import { ONE_PICTURE } from "@/core/destinations";
import { AppError } from "@/core/errors";
import type { Channel } from "@/core/vocabulary";
import { NotPosted, type Media, type Outcome, type Publisher, type PublishInput } from "../publisher";
import { allowedFor, call, CHECK_WAIT_MS, dataOf, isHosted } from "./http";
import { finishPostproxyLink, postproxyPlacements, startPostproxyLink } from "./linking";
import { captionFits, platformParams } from "./params";

// Posts through Postproxy, which hands each post to its platform and reports
// what the platform said. The media goes up with the post, so nothing has to
// be public for Postproxy or the platform to fetch. Each platform gets its
// own post, so one platform refusing never hides another's answer.

type PlatformEntry = { status?: string; permalink?: string | null };
type StatsBody = Record<string, { platforms?: { records?: { stats?: Record<string, unknown> }[] }[] }>;
// Postproxy takes at most this many posts in one stats call.
const STATS_BATCH = 50;

// The newest snapshot's numbers; anything that is not a number is dropped.
function latestNumbers(entry: StatsBody[string] | undefined): Record<string, number> | null {
  const stats = entry?.platforms?.[0]?.records?.at(-1)?.stats;
  if (!stats) return null;
  const numbers = Object.entries(stats).filter((pair): pair is [string, number] => typeof pair[1] === "number" && Number.isFinite(pair[1]));
  return numbers.length > 0 ? Object.fromEntries(numbers) : null;
}
type PostBody = { id?: string; status?: string; platforms?: PlatformEntry[] };

const POSTPROXY_CHANNELS: readonly Channel[] = ["instagram", "facebook", "linkedin", "tiktok", "youtube", "pinterest", "google_business"];

// The provider's words for where a post is, mapped to ours. Anything not yet
// final, including a retry the provider is waiting on, is still waiting.
function outcomeOf(entry: PlatformEntry, post: PostBody): Outcome {
  const status = entry.status || post.status || "";
  if (status === "published") return { state: "live", permalink: entry.permalink || null };
  if (status === "failed" || status === "media_processing_failed") return { state: "refused", permalink: null };
  return { state: "waiting", permalink: null };
}

function mayPostTo(channel: Channel, profileKey: string | null): string {
  if (!profileKey) throw new AppError("forbidden", `No ${channel} account is linked`);
  if (!isHosted() && profileKey !== allowedFor(channel)) throw new AppError("forbidden", `This copy may not post to that ${channel} account`);
  return profileKey;
}

function mediaFits(channel: Channel, media: Media): Media {
  return ONE_PICTURE.includes(channel) && !media.video ? { pictures: media.pictures.slice(0, 1), video: null } : media;
}

function formFor(input: PublishInput, profileKey: string): FormData {
  const media = mediaFits(input.channel, input.media);
  const form = new FormData();
  if (input.caption) form.append("post[body]", captionFits(input.channel, input.caption));
  form.append("profiles[]", profileKey);
  form.append("platforms", JSON.stringify({ [input.channel]: platformParams(input) }));
  if (media.video) form.append("media[]", new Blob([new Uint8Array(media.video.bytes)], { type: "video/mp4" }), media.video.fileName);
  for (const picture of media.pictures) form.append("media[]", new Blob([new Uint8Array(picture.bytes)], { type: "image/jpeg" }), picture.fileName);
  return form;
}

export const postproxyPublisher: Publisher = {
  postsVideo: true,
  connects: POSTPROXY_CHANNELS,
  postsTo: POSTPROXY_CHANNELS,
  startLink: startPostproxyLink,
  finishLink: finishPostproxyLink,
  placements: postproxyPlacements,

  async publish(input) {
    const profileKey = mayPostTo(input.channel, input.profileKey);
    const response = await call("/api/posts", { method: "POST", body: formFor(input, profileKey) });
    if (response.status >= 400 && response.status < 500) {
      throw new NotPosted(`Postproxy refused the ${input.channel} post: ${response.status} ${(await response.text().catch(() => "")).slice(0, 300)}`);
    }
    if (!response.ok) throw new Error(`Postproxy answered ${response.status} to a post; it may or may not have been taken`);
    const post = await dataOf<PostBody>(response);
    if (!post.id) throw new Error("Postproxy took the post but returned no id");
    return { postKey: post.id };
  },

  async check(postKey) {
    const response = await call(`/api/posts/${encodeURIComponent(postKey)}`, {}, CHECK_WAIT_MS);
    if (!response.ok) throw new Error(`Postproxy answered ${response.status} when asked about post ${postKey}`);
    const post = await dataOf<PostBody>(response);
    return outcomeOf(post.platforms?.[0] ?? {}, post);
  },

  async results(postKeys) {
    const found = new Map<string, Record<string, number>>();
    for (let start = 0; start < postKeys.length; start += STATS_BATCH) {
      const batch = postKeys.slice(start, start + STATS_BATCH);
      const response = await call(`/api/posts/stats?post_ids=${batch.map(encodeURIComponent).join(",")}`, {}, CHECK_WAIT_MS);
      if (!response.ok) throw new Error(`Postproxy answered ${response.status} when asked for post stats`);
      const body = await dataOf<StatsBody>(response);
      for (const key of batch) {
        const numbers = latestNumbers(body[key]);
        if (numbers) found.set(key, numbers);
      }
    }
    return found;
  },
};
