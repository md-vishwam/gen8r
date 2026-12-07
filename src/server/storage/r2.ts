import { AwsClient } from "aws4fetch";
import { contentType, type FileStore } from "./keys";

// Cloudflare R2 speaks the S3 protocol. The bucket stays private: the app
// reads files for the customer, and anything shared outside gets a link
// that expires.

const SETTINGS = ["R2_ENDPOINT", "R2_BUCKET", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY"] as const;
const WAIT_MS = 30_000;
const RETRIES = 2;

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
  held = { client: new AwsClient({ accessKeyId, secretAccessKey, service: "s3", region: "auto", retries: RETRIES }), base };
  return held;
}

async function refused(response: Response, action: string, key: string): Promise<Error> {
  const detail = (await response.text().catch(() => "")).match(/<Code>([^<]+)<\/Code>/)?.[1] ?? "";
  return new Error(`R2 ${action} ${key} failed: ${response.status} ${detail}`.trim());
}

export const r2Store: FileStore = {
  async put(key, bytes) {
    const { client, base } = connection();
    const response = await client.fetch(`${base}/${key}`, { method: "PUT", body: new Uint8Array(bytes), headers: { "Content-Type": contentType(key) }, signal: AbortSignal.timeout(WAIT_MS) });
    if (!response.ok) throw await refused(response, "write", key);
  },
  async get(key) {
    const { client, base } = connection();
    const response = await client.fetch(`${base}/${key}`, { signal: AbortSignal.timeout(WAIT_MS) });
    if (response.status === 404) return null;
    if (!response.ok) throw await refused(response, "read", key);
    return Buffer.from(await response.arrayBuffer());
  },
};
