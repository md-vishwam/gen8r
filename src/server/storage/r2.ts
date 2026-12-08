import { AwsClient } from "aws4fetch";
import { contentType, type FileStore } from "./keys";

// Cloudflare R2 speaks the S3 protocol. The bucket stays private: the app
// reads files for the customer, and anything shared outside gets a link
// that expires.

const SETTINGS = ["R2_ENDPOINT", "R2_BUCKET", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY"] as const;
const WAIT_MS = 30_000;
const TRIES = 3;

export function r2Configured(): boolean {
  return SETTINGS.some((name) => process.env[name]);
}

// Half a set of settings is a mistake, and a quiet fall back to local disk
// would hide it until files went missing.
function settings() {
  const missing = SETTINGS.filter((name) => !process.env[name]);
  if (missing.length > 0) throw new Error(`R2 settings are incomplete. Missing: ${missing.join(", ")}`);
  const read = (name: (typeof SETTINGS)[number]) => process.env[name] ?? "";
  // A bucket name inside the address would put every file one folder deep.
  if (new URL(read("R2_ENDPOINT")).pathname.replace(/\/+$/, "") !== "") throw new Error("R2_ENDPOINT should be the account address only, without the bucket name");
  return { base: `${read("R2_ENDPOINT").replace(/\/+$/, "")}/${read("R2_BUCKET")}`, accessKeyId: read("R2_ACCESS_KEY_ID"), secretAccessKey: read("R2_SECRET_ACCESS_KEY") };
}

let held: { client: AwsClient; base: string } | null = null;

function connection() {
  if (held) return held;
  const { base, accessKeyId, secretAccessKey } = settings();
  held = { client: new AwsClient({ accessKeyId, secretAccessKey, service: "s3", region: "auto" }), base };
  return held;
}

async function refused(response: Response, action: string, key: string): Promise<Error> {
  const detail = (await response.text().catch(() => "")).match(/<Code>([^<]+)<\/Code>/)?.[1] ?? "";
  return new Error(`R2 ${action} ${key} failed: ${response.status} ${detail}`.trim());
}

const worthRetrying = (status: number) => status === 429 || status >= 500;

// Signs the request, then sends the bytes themselves rather than the signed
// Request object. Inside Next.js a Request's body is re-streamed without its
// length, and R2 refuses a write that does not say how big it is.
async function send(method: "GET" | "PUT" | "DELETE", key: string, body?: Uint8Array<ArrayBuffer>, type?: string): Promise<Response> {
  const { client, base } = connection();
  let last: Response | null = null;
  for (let attempt = 1; attempt <= TRIES; attempt += 1) {
    const signed = await client.sign(`${base}/${key}`, { method, body, headers: type ? { "Content-Type": type } : undefined });
    try {
      last = await fetch(signed.url, { method, headers: signed.headers, body, signal: AbortSignal.timeout(WAIT_MS) });
      if (!worthRetrying(last.status)) return last;
    } catch (error) {
      if (attempt === TRIES) throw error;
    }
  }
  return last as Response;
}

// A link that lets whoever holds it read or write one file, for a short while.
// It works from any network, so a worker elsewhere needs no key of its own.
export async function r2SignedLink(key: string, method: "GET" | "PUT", seconds: number): Promise<string> {
  const { client, base } = connection();
  const url = new URL(`${base}/${key}`);
  url.searchParams.set("X-Amz-Expires", String(seconds));
  return (await client.sign(url.toString(), { method, aws: { signQuery: true } })).url;
}

// One page of a listing holds up to 1,000 keys, far more than one folder here.
async function keysUnder(prefix: string): Promise<string[]> {
  const { client, base } = connection();
  const url = new URL(base);
  url.searchParams.set("list-type", "2");
  url.searchParams.set("prefix", prefix);
  const response = await client.fetch(url.toString(), { signal: AbortSignal.timeout(WAIT_MS) });
  if (!response.ok) throw await refused(response, "list", prefix);
  return [...(await response.text()).matchAll(/<Key>([^<]+)<\/Key>/g)].map((match) => match[1]);
}

export const r2Store: FileStore = {
  async put(key, bytes) {
    const response = await send("PUT", key, new Uint8Array(bytes), contentType(key));
    if (!response.ok) throw await refused(response, "write", key);
  },
  async get(key) {
    const response = await send("GET", key);
    if (response.status === 404) return null;
    if (!response.ok) throw await refused(response, "read", key);
    return Buffer.from(await response.arrayBuffer());
  },
  async removeFolder(prefix) {
    for (const key of await keysUnder(prefix)) {
      const response = await send("DELETE", key);
      if (!response.ok && response.status !== 404) throw await refused(response, "delete", key);
    }
  },
};
