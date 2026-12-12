import { AppError } from "@/core/errors";
import type { Channel } from "@/core/vocabulary";
import { NotPosted, type Outcome, type Publisher } from "../publisher";

// Posts through Postproxy, which hands the post to Instagram and reports what
// Instagram said. The pictures go up with the post, so nothing has to be
// public for Postproxy or Instagram to fetch.

// POSTPROXY_PROFILES names the only accounts this copy may post to, as
// channel=profile id pairs. A post never names a bare platform: given just
// "instagram", Postproxy picks the first account linked to the key.

const DEFAULT_BASE = "https://api.postproxy.dev";
const WAIT_MS = 60_000;
const CHECK_WAIT_MS = 15_000;

type PlatformEntry = { status?: string; permalink?: string | null };
type PostBody = { id?: string; status?: string; platforms?: PlatformEntry[] };
type ProfileBody = { name?: string; username?: string; platform?: string; status?: string };

function base(): string {
  return (process.env.POSTPROXY_BASE_URL || DEFAULT_BASE).replace(/\/+$/, "");
}

function apiKey(): string {
  const key = process.env.POSTPROXY_API_KEY;
  if (!key) throw new Error("POSTPROXY_API_KEY is not set");
  return key;
}

export function allowedProfiles(): Map<string, string> {
  const pairs = (process.env.POSTPROXY_PROFILES ?? "").split(",").map((pair) => pair.split("=").map((part) => part.trim()));
  return new Map(pairs.filter(([channel, profile]) => channel && profile).map(([channel, profile]) => [channel, profile]));
}

function allowedFor(channel: Channel): string {
  const profile = allowedProfiles().get(channel);
  if (!profile) throw new AppError("forbidden", `This copy may not post to ${channel}. Add it to POSTPROXY_PROFILES.`);
  return profile;
}

async function call(path: string, init: RequestInit = {}, waitMs = WAIT_MS): Promise<Response> {
  return fetch(`${base()}${path}`, { ...init, headers: { Authorization: `Bearer ${apiKey()}`, ...init.headers }, signal: AbortSignal.timeout(waitMs) });
}

// The provider's words for where a post is, mapped to ours. Anything not yet
// final, including a retry the provider is waiting on, is still waiting.
function outcomeOf(entry: PlatformEntry, post: PostBody): Outcome {
  const status = entry.status || post.status || "";
  if (status === "published") return { state: "live", permalink: entry.permalink || null };
  if (status === "failed" || status === "media_processing_failed") return { state: "refused", permalink: null };
  return { state: "waiting", permalink: null };
}

export const postproxyPublisher: Publisher = {
  postsVideo: true,
  connects: ["instagram", "facebook", "linkedin", "tiktok", "youtube", "pinterest", "google_business"],
  postsTo: ["instagram"],

  async link(channel) {
    const profileKey = allowedFor(channel);
    const response = await call(`/api/profiles/${encodeURIComponent(profileKey)}`, {}, CHECK_WAIT_MS);
    if (!response.ok) throw new AppError("forbidden", `Postproxy does not know the ${channel} profile in POSTPROXY_PROFILES`);
    const body = (await response.json()) as { data?: ProfileBody } & ProfileBody;
    const profile = body.data ?? body;
    if (profile.platform !== channel) throw new AppError("forbidden", `The profile in POSTPROXY_PROFILES for ${channel} is a ${profile.platform} account`);
    if (profile.status && profile.status !== "active") throw new AppError("forbidden", `The ${channel} account needs reconnecting in Postproxy (${profile.status})`);
    // "name" is the display name, which is often a person's; the handle is the username.
    const handle = profile.username || profile.name;
    return { profileKey, handle: handle ? `@${handle}` : channel };
  },

  async publish({ channel, profileKey, caption, media }) {
    if (!profileKey || profileKey !== allowedFor(channel)) throw new AppError("forbidden", `This copy may not post to that ${channel} account`);
    if (channel !== "instagram") throw new AppError("forbidden", "Only Instagram is wired to Postproxy so far");
    const form = new FormData();
    form.append("post[body]", caption);
    form.append("profiles[]", profileKey);
    form.append("platforms", JSON.stringify({ [channel]: media.video ? { format: "reel" } : {} }));
    if (media.video) form.append("media[]", new Blob([new Uint8Array(media.video.bytes)], { type: "video/mp4" }), media.video.fileName);
    for (const picture of media.pictures) form.append("media[]", new Blob([new Uint8Array(picture.bytes)], { type: "image/jpeg" }), picture.fileName);

    const response = await call("/api/posts", { method: "POST", body: form });
    if (response.status >= 400 && response.status < 500) {
      throw new NotPosted(`Postproxy refused the post: ${response.status} ${(await response.text().catch(() => "")).slice(0, 300)}`);
    }
    if (!response.ok) throw new Error(`Postproxy answered ${response.status} to a post; it may or may not have been taken`);
    const body = (await response.json()) as { data?: PostBody } & PostBody;
    const post = body.data ?? body;
    if (!post.id) throw new Error("Postproxy took the post but returned no id");
    return { postKey: post.id };
  },

  async check(postKey) {
    const response = await call(`/api/posts/${encodeURIComponent(postKey)}`, {}, CHECK_WAIT_MS);
    if (!response.ok) throw new Error(`Postproxy answered ${response.status} when asked about post ${postKey}`);
    const body = (await response.json()) as { data?: PostBody } & PostBody;
    const post = body.data ?? body;
    return outcomeOf(post.platforms?.[0] ?? {}, post);
  },
};
