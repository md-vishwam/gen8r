import { OWN_PROFILE } from "@/core/destinations";
import { AppError } from "@/core/errors";
import type { Channel } from "@/core/vocabulary";
import type { Link, LinkStart, Placement } from "../publisher";
import { allowedFor, call, CHECK_WAIT_MS, dataOf, failure, isHosted } from "./http";

// Linking a brand's accounts through Postproxy, and listing where on an
// account a post can land.

type ProfileBody = { id?: string; name?: string; username?: string; platform?: string; status?: string };

// "name" is often a person's display name; the handle is the username.
function linkOf(profile: ProfileBody, channel: Channel): Link {
  const handle = profile.username || profile.name;
  return { profileKey: profile.id ?? null, handle: handle ? (handle.startsWith("@") ? handle : `@${handle}`) : channel };
}

async function allowedLink(channel: Channel): Promise<Link> {
  const profileKey = allowedFor(channel);
  const response = await call(`/api/profiles/${encodeURIComponent(profileKey)}`, {}, CHECK_WAIT_MS);
  if (!response.ok) throw new AppError("forbidden", `Postproxy does not know the ${channel} profile in POSTPROXY_PROFILES`);
  const profile = await dataOf<ProfileBody>(response);
  if (profile.platform !== channel) throw new AppError("forbidden", `The profile in POSTPROXY_PROFILES for ${channel} is a ${profile.platform} account`);
  if (profile.status && profile.status !== "active") throw new AppError("forbidden", `The ${channel} account needs reconnecting in Postproxy (${profile.status})`);
  return { ...linkOf(profile, channel), profileKey };
}

// The group is named after the brand so it can be found in Postproxy's own screens.
async function ensureGroup(groupKey: string | null, brandName: string): Promise<string> {
  if (groupKey) return groupKey;
  const response = await call("/api/profile_groups", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ profile_group: { name: brandName } }) });
  if (!response.ok) throw await failure(response, "making a profile group");
  const group = await dataOf<{ id?: string }>(response);
  if (!group.id) throw new Error("Postproxy made a profile group but returned no id");
  return group.id;
}

export async function startPostproxyLink(input: { channel: Channel; brandName: string; groupKey: string | null; returnUrl: string }): Promise<LinkStart> {
  if (!isHosted()) return { groupKey: null, state: "linked", link: await allowedLink(input.channel) };
  const groupKey = await ensureGroup(input.groupKey, input.brandName);
  const response = await call(`/api/profile_groups/${encodeURIComponent(groupKey)}/initialize_connection`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ platform: input.channel, redirect_url: input.returnUrl }),
  });
  if (!response.ok) throw await failure(response, `starting a ${input.channel} connection`);
  const started = await dataOf<{ url?: string }>(response);
  if (!started.url) throw new Error("Postproxy started a connection but returned no address");
  return { groupKey, state: "redirect", url: started.url };
}

export async function finishPostproxyLink(input: { channel: Channel; groupKey: string | null }): Promise<Link | null> {
  if (!isHosted()) return allowedLink(input.channel);
  if (!input.groupKey) return null;
  const response = await call(`/api/profiles?profile_group_id=${encodeURIComponent(input.groupKey)}`, {}, CHECK_WAIT_MS);
  if (!response.ok) throw await failure(response, "listing profiles");
  const profiles = await dataOf<ProfileBody[]>(response);
  const found = profiles.find((profile) => profile.platform === input.channel && (!profile.status || profile.status === "active"));
  return found ? linkOf(found, input.channel) : null;
}

export async function postproxyPlacements(input: { channel: Channel; profileKey: string | null }): Promise<Placement[]> {
  if (!input.profileKey) return [];
  const response = await call(`/api/profiles/${encodeURIComponent(input.profileKey)}/placements`, {}, CHECK_WAIT_MS);
  if (!response.ok) throw await failure(response, `listing ${input.channel} placements`);
  const placements = await dataOf<{ id?: string | null; name?: string }[]>(response);
  return placements.map((placement) => ({ key: placement.id ?? OWN_PROFILE, name: placement.name || "Unnamed" }));
}
