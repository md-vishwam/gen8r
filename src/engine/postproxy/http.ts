import { AppError } from "@/core/errors";
import type { Channel } from "@/core/vocabulary";

// Talking to Postproxy. With POSTPROXY_PROFILES (development and test) it
// posts only to the channel=profile id pairs named there. With
// POSTPROXY_CONNECT=hosted (production) each brand gets a profile group and
// owners sign in on the platform; that needs a full account access key.

const DEFAULT_BASE = "https://api.postproxy.dev";
export const WAIT_MS = 60_000;
export const CHECK_WAIT_MS = 15_000;

function base(): string {
  return (process.env.POSTPROXY_BASE_URL || DEFAULT_BASE).replace(/\/+$/, "");
}

function apiKey(): string {
  const key = process.env.POSTPROXY_API_KEY;
  if (!key) throw new Error("POSTPROXY_API_KEY is not set");
  return key;
}

export function isHosted(): boolean {
  return process.env.POSTPROXY_CONNECT === "hosted" && !process.env.POSTPROXY_PROFILES;
}

export function allowedProfiles(): Map<string, string> {
  const pairs = (process.env.POSTPROXY_PROFILES ?? "").split(",").map((pair) => pair.split("=").map((part) => part.trim()));
  return new Map(pairs.filter(([channel, profile]) => channel && profile).map(([channel, profile]) => [channel, profile]));
}

export function allowedFor(channel: Channel): string {
  const profile = allowedProfiles().get(channel);
  if (!profile) throw new AppError("forbidden", `This copy may not post to ${channel}. Add it to POSTPROXY_PROFILES.`);
  return profile;
}

export async function call(path: string, init: RequestInit = {}, waitMs = WAIT_MS): Promise<Response> {
  return fetch(`${base()}${path}`, { ...init, headers: { Authorization: `Bearer ${apiKey()}`, ...init.headers }, signal: AbortSignal.timeout(waitMs) });
}

// Postproxy wraps most answers in "data"; a few come bare.
export async function dataOf<Value>(response: Response): Promise<Value> {
  const body = (await response.json()) as { data?: Value } & Value;
  return (body.data ?? body) as Value;
}

export async function failure(response: Response, doing: string): Promise<Error> {
  return new Error(`Postproxy answered ${response.status} to ${doing}: ${(await response.text().catch(() => "")).slice(0, 300)}`);
}
