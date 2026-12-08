import { createSign } from "node:crypto";
import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";

// An access token for Google Cloud, from a service account key in
// GOOGLE_SERVICE_ACCOUNT_KEY (JSON, or the same base64-encoded) or, on a
// laptop, from `gcloud auth application-default login`.

const SCOPE = "https://www.googleapis.com/auth/cloud-platform";
const DEFAULT_TOKEN_URL = "https://oauth2.googleapis.com/token";
const WAIT_MS = 15_000;
const EARLY_SECONDS = 120;

type ServiceAccount = { type: "service_account"; client_email: string; private_key: string; private_key_id?: string; token_uri?: string };
type UserCredentials = { type: "authorized_user"; client_id: string; client_secret: string; refresh_token: string; quota_project_id?: string };
type Credentials = ServiceAccount | UserCredentials;

export type GoogleAccess = { token: string; headers: Record<string, string> };

let held: { access: GoogleAccess; expiresAt: number } | null = null;

function fromSetting(value: string): Credentials {
  const text = value.trim().startsWith("{") ? value : Buffer.from(value, "base64").toString("utf8");
  return JSON.parse(text) as Credentials;
}

async function credentials(): Promise<Credentials> {
  const key = process.env.GOOGLE_SERVICE_ACCOUNT_KEY;
  if (key) return fromSetting(key);
  const file = process.env.GOOGLE_APPLICATION_CREDENTIALS || join(homedir(), ".config", "gcloud", "application_default_credentials.json");
  const text = await readFile(file, "utf8").catch(() => null);
  if (!text) throw new Error("No Google credentials: set GOOGLE_SERVICE_ACCOUNT_KEY, or run gcloud auth application-default login");
  return JSON.parse(text) as Credentials;
}

const base64url = (value: string | Buffer) => Buffer.from(value).toString("base64url");

function assertion(account: ServiceAccount, tokenUrl: string): string {
  const now = Math.floor(Date.now() / 1000);
  const header = base64url(JSON.stringify({ alg: "RS256", typ: "JWT", kid: account.private_key_id }));
  const claims = base64url(JSON.stringify({ iss: account.client_email, scope: SCOPE, aud: tokenUrl, iat: now, exp: now + 3600 }));
  const signature = createSign("RSA-SHA256").update(`${header}.${claims}`).sign(account.private_key);
  return `${header}.${claims}.${base64url(signature)}`;
}

async function exchange(tokenUrl: string, form: Record<string, string>): Promise<{ access_token: string; expires_in: number }> {
  const response = await fetch(tokenUrl, { method: "POST", body: new URLSearchParams(form), signal: AbortSignal.timeout(WAIT_MS) });
  if (!response.ok) throw new Error(`Google refused the sign-in: ${response.status} ${(await response.text().catch(() => "")).slice(0, 200)}`);
  return (await response.json()) as { access_token: string; expires_in: number };
}

export async function googleAccess(): Promise<GoogleAccess> {
  if (held && held.expiresAt > Date.now()) return held.access;
  const found = await credentials();
  let answer: { access_token: string; expires_in: number };
  const headers: Record<string, string> = {};
  if (found.type === "service_account") {
    const tokenUrl = found.token_uri || DEFAULT_TOKEN_URL;
    answer = await exchange(tokenUrl, { grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: assertion(found, tokenUrl) });
  } else {
    answer = await exchange(DEFAULT_TOKEN_URL, { grant_type: "refresh_token", client_id: found.client_id, client_secret: found.client_secret, refresh_token: found.refresh_token });
    // A person's own sign-in bills API calls to the project they chose for it.
    if (found.quota_project_id) headers["x-goog-user-project"] = found.quota_project_id;
  }
  const access = { token: answer.access_token, headers: { Authorization: `Bearer ${answer.access_token}`, ...headers } };
  held = { access, expiresAt: Date.now() + (answer.expires_in - EARLY_SECONDS) * 1000 };
  return access;
}
