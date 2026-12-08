import { lookup, type LookupAddress } from "node:dns";
import { BlockList, isIP } from "node:net";
import { Agent, fetch } from "undici";

// Fetches a page a customer pointed us at, and only ever from the public
// internet. A website address is something anyone can type, so without this a
// visitor could make our server read its own private network. Every hop of a
// redirect is checked, and so is the address each connection actually uses.

const USER_AGENT = "Gen8rBot/1.0 (+https://gen8r.ai)";
const WAIT_MS = 8000;
const MAX_REDIRECTS = 5;

const PRIVATE = new BlockList();
for (const [network, prefix] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12],
  ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["224.0.0.0", 3],
] as const) PRIVATE.addSubnet(network, prefix, "ipv4");
for (const [network, prefix] of [["::", 128], ["::1", 128], ["fc00::", 7], ["fe80::", 10], ["ff00::", 8]] as const) PRIVATE.addSubnet(network, prefix, "ipv6");

export class SiteRefused extends Error {}

export function isPublicAddress(address: string): boolean {
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(address);
  if (mapped) return isPublicAddress(mapped[1]);
  const family = isIP(address);
  if (family === 0) return false;
  return !PRIVATE.check(address, family === 4 ? "ipv4" : "ipv6");
}

type LookupCallback = (error: NodeJS.ErrnoException | null, address: string | LookupAddress[], family?: number) => void;

// Checked at connect time, so a name that resolves somewhere public for our
// check and somewhere private a moment later still cannot get through.
function publicLookup(hostname: string, options: object, callback: LookupCallback): void {
  lookup(hostname, { ...options, all: true }, (error, addresses) => {
    if (error) return callback(error, []);
    const unsafe = addresses.find((entry) => !isPublicAddress(entry.address));
    if (unsafe || addresses.length === 0) return callback(new SiteRefused(`${hostname} is not a public address`), []);
    const wantsAll = (options as { all?: boolean }).all;
    return wantsAll ? callback(null, addresses) : callback(null, addresses[0].address, addresses[0].family);
  });
}

const agent = new Agent({ connect: { lookup: publicLookup as never }, headersTimeout: WAIT_MS, bodyTimeout: WAIT_MS });

export function websiteUrl(raw: string): URL {
  const trimmed = raw.trim();
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed) && !/^https?:\/\//i.test(trimmed)) throw new SiteRefused("Only web addresses can be read");
  const url = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
  checkUrl(url);
  return url;
}

function checkUrl(url: URL): void {
  if (url.protocol !== "https:" && url.protocol !== "http:") throw new SiteRefused("Only web addresses can be read");
  if (url.port && url.port !== "80" && url.port !== "443") throw new SiteRefused("Only the standard web ports can be read");
  if (url.username || url.password) throw new SiteRefused("Addresses with a sign-in in them are not read");
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (isIP(host) && !isPublicAddress(host)) throw new SiteRefused(`${host} is not a public address`);
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".internal") || host.endsWith(".local")) throw new SiteRefused(`${host} is not public`);
}

export type Fetched = { url: string; contentType: string; body: string };

// Reads at most maxBytes, so a huge or endless page cannot fill memory.
async function readCapped(body: AsyncIterable<Uint8Array> | null, maxBytes: number): Promise<string> {
  if (!body) return "";
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of body) {
    size += chunk.length;
    if (size > maxBytes) break;
    chunks.push(Buffer.from(chunk));
  }
  return Buffer.concat(chunks).toString("utf8");
}

export async function safeFetch(start: URL, accept: RegExp, maxBytes: number): Promise<Fetched | null> {
  let url = start;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    checkUrl(url);
    const response = await fetch(url, {
      dispatcher: agent,
      redirect: "manual",
      headers: { "User-Agent": USER_AGENT, Accept: "text/html,text/css;q=0.9,*/*;q=0.5" },
      signal: AbortSignal.timeout(WAIT_MS),
    }).catch((error: Error) => {
      // A refusal from the address check arrives wrapped; say it plainly.
      throw error.cause instanceof SiteRefused ? error.cause : error;
    });
    const location = response.headers.get("location");
    if (response.status >= 300 && response.status < 400 && location) {
      await response.body?.cancel();
      url = new URL(location, url);
      continue;
    }
    const contentType = response.headers.get("content-type") ?? "";
    if (!response.ok || !accept.test(contentType)) {
      await response.body?.cancel();
      return null;
    }
    return { url: url.toString(), contentType, body: await readCapped(response.body, maxBytes) };
  }
  throw new SiteRefused("Too many redirects");
}
