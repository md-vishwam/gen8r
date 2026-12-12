import { and, eq } from "drizzle-orm";
import type { ChannelRecord, PlatformRecord } from "@/core/contracts";
import { getDb, type Db } from "@/core/db";
import { PLACED } from "@/core/destinations";
import { AppError } from "@/core/errors";
import { newId } from "@/core/ids";
import { brands, channels } from "@/core/schema";
import { CHANNELS, type Channel } from "@/core/vocabulary";
import { publisher } from "@/engine";
import type { Link, Placement } from "@/engine/publisher";
import { appUrl } from "../settings";
import { logStep } from "../steps";
import { loadBrand } from "./brands";

type BrandRow = typeof brands.$inferSelect;

export async function listChannels(brandId: string): Promise<ChannelRecord[]> {
  const db = await getDb();
  return db.select().from(channels).where(eq(channels.brandId, brandId));
}

// Every platform, with whether an account can be linked there and whether a
// post can go there yet. The answer depends on the publisher in use.
export function listPlatforms(): PlatformRecord[] {
  const sender = publisher();
  return CHANNELS.map((channel) => ({ channel, canConnect: sender.connects.includes(channel), canPost: sender.postsTo.includes(channel) }));
}

// A platform with only one place to post, such as one Facebook Page, has it
// chosen at once; with several, the owner picks.
async function saveLink(db: Db, brand: BrandRow, channel: Channel, link: Link): Promise<void> {
  const places = PLACED.includes(channel) ? await publisher().placements({ channel, profileKey: link.profileKey }) : [];
  const only = places.length === 1 ? places[0] : null;
  await db.insert(channels).values({ id: newId("channel"), brandId: brand.id, channel, handle: link.handle, providerProfileKey: link.profileKey, placementKey: only?.key ?? null, placementName: only?.name ?? null });
  await logStep(db, brand.id, "channel_connected", { channel });
}

// Starts linking an account. Some providers link at once; others send the
// owner to the platform to sign in, and the screen they come back to finishes.
export async function connectChannel(brandId: string, channel: Channel, returnTo: string): Promise<{ links: ChannelRecord[]; redirectUrl: string | null }> {
  const db = await getDb();
  const brand = await loadBrand(brandId);
  if (!brand.accountId) throw new AppError("account_required", "Keep your posts before connecting a channel");
  if (!publisher().connects.includes(channel)) throw new AppError("forbidden", "Connecting this platform is not available yet");
  if (!returnTo.startsWith(`/b/${brandId}/`)) throw new AppError("invalid_input", "That page is not this brand's", "returnTo");
  if ((await listChannels(brandId)).some((link) => link.channel === channel)) return { links: await listChannels(brandId), redirectUrl: null };

  const returnUrl = `${appUrl()}${returnTo}${returnTo.includes("?") ? "&" : "?"}linked=${channel}`;
  const start = await publisher().startLink({ channel, brandName: brand.name, groupKey: brand.providerGroupKey, returnUrl });
  if (start.groupKey && start.groupKey !== brand.providerGroupKey) await db.update(brands).set({ providerGroupKey: start.groupKey, updatedAt: new Date() }).where(eq(brands.id, brandId));
  if (start.state === "redirect") return { links: await listChannels(brandId), redirectUrl: start.url };
  await saveLink(db, brand, channel, start.link);
  return { links: await listChannels(brandId), redirectUrl: null };
}

export async function finishConnect(brandId: string, channel: Channel): Promise<ChannelRecord[]> {
  const db = await getDb();
  const brand = await loadBrand(brandId);
  if ((await listChannels(brandId)).some((link) => link.channel === channel)) return listChannels(brandId);
  const link = await publisher().finishLink({ channel, brandName: brand.name, groupKey: brand.providerGroupKey });
  if (!link) throw new AppError("channel_not_connected", "The account did not come back connected");
  await saveLink(db, brand, channel, link);
  return listChannels(brandId);
}

export async function placementsFor(brandId: string, channel: Channel): Promise<Placement[]> {
  const link = (await listChannels(brandId)).find((candidate) => candidate.channel === channel);
  if (!link) throw new AppError("channel_not_connected", "Connect this channel first");
  return publisher().placements({ channel, profileKey: link.providerProfileKey });
}

export async function choosePlacement(brandId: string, channel: Channel, placementKey: string): Promise<ChannelRecord[]> {
  const db = await getDb();
  const place = (await placementsFor(brandId, channel)).find((candidate) => candidate.key === placementKey);
  if (!place) throw new AppError("invalid_input", "That is not one of this account's places to post", "placementKey");
  await db.update(channels).set({ placementKey: place.key, placementName: place.name }).where(and(eq(channels.brandId, brandId), eq(channels.channel, channel)));
  return listChannels(brandId);
}

// Forgets the link to a platform. The account itself is untouched, and posts
// that went out stay where they are.
export async function disconnectChannel(brandId: string, channel: Channel): Promise<ChannelRecord[]> {
  const db = await getDb();
  const removed = await db.delete(channels).where(and(eq(channels.brandId, brandId), eq(channels.channel, channel))).returning({ id: channels.id });
  if (removed.length > 0) await logStep(db, brandId, "channel_disconnected", { channel });
  return listChannels(brandId);
}
