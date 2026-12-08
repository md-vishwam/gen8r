import { AppError } from "@/core/errors";

// Cloudflare Turnstile stands between the two email forms and a bot that would
// use them to mail strangers from our domain. Without a secret the check is
// skipped, which is safe only while EMAIL_ALLOWLIST keeps mail to our own
// addresses, so a deployed copy open to anyone refuses to run without one.

const VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const WAIT_MS = 10_000;
const LOOKS_LIKE_IP = /^[0-9a-f.:]+$/i;

function mailIsOpen(): boolean {
  return (process.env.EMAIL_ALLOWLIST ?? "").split(",").some((entry) => entry.trim() === "*");
}

type Verdict = { success?: boolean; "error-codes"?: string[] };

async function askCloudflare(secret: string, token: string, requester: string): Promise<Verdict | null> {
  const form = new URLSearchParams({ secret, response: token });
  if (LOOKS_LIKE_IP.test(requester)) form.set("remoteip", requester);
  try {
    const response = await fetch(VERIFY_URL, { method: "POST", body: form, signal: AbortSignal.timeout(WAIT_MS) });
    if (!response.ok) throw new Error(`Cloudflare answered ${response.status}`);
    return (await response.json()) as Verdict;
  } catch (error) {
    console.error("[turnstile] could not reach Cloudflare; letting the request through", error);
    return null;
  }
}

// An outage at Cloudflare lets the request through rather than locking every
// customer out; the per-address and per-requester limits still hold.
export async function confirmHuman(token: string | undefined, requester: string): Promise<void> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) {
    if (process.env.NODE_ENV === "production" && mailIsOpen()) throw new Error("TURNSTILE_SECRET_KEY must be set once EMAIL_ALLOWLIST is *");
    return;
  }
  if (!token) throw new AppError("not_human", "Confirm you are a person and try again");
  const verdict = await askCloudflare(secret, token, requester);
  if (verdict && !verdict.success) {
    console.warn(`[turnstile] refused: ${(verdict["error-codes"] ?? []).join(",") || "no reason given"}`);
    throw new AppError("not_human", "Confirm you are a person and try again");
  }
}
