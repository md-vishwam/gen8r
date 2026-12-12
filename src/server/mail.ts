import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

// Sends through Resend when RESEND_API_KEY is set. Until EMAIL_ALLOWLIST is
// "*", mail goes only to the addresses on it, so a test copy never writes to
// a stranger. Without a key, on a laptop, the email lands in .data/outbox and
// the terminal instead, with an .html copy to open in a browser.

const RESEND_URL = "https://api.resend.com/emails";
// The sender must be on a domain Resend has verified; gen8r.ai is.
const DEFAULT_FROM = "Gen8r <hello@gen8r.ai>";
const WAIT_MS = 10_000;
const OUTBOX = join(process.cwd(), ".data", "outbox");

export type Email = { to: string; subject: string; text: string; html: string; headers?: Record<string, string> };

function allowed(to: string): boolean {
  const list = (process.env.EMAIL_ALLOWLIST ?? "").split(",").map((entry) => entry.trim().toLowerCase()).filter(Boolean);
  return list.includes("*") || list.includes(to.toLowerCase());
}

async function keepLocally(email: Email, reason: string): Promise<void> {
  if (process.env.NODE_ENV === "production") {
    console.error(`[mail] not sent to ${email.to}: ${reason}`);
    return;
  }
  await mkdir(OUTBOX, { recursive: true });
  const name = `${Date.now()}-${email.to.replace(/[^a-z0-9@.]/gi, "_")}.txt`;
  await writeFile(join(OUTBOX, name), `To: ${email.to}\nSubject: ${email.subject}\n\n${email.text}\n`);
  await writeFile(join(OUTBOX, name.replace(/\.txt$/, ".html")), email.html);
  console.log(`[mail] not sent (${reason}). To ${email.to}: ${email.subject}\n${email.text}`);
}

// Never throws: a failed email is logged, and the person can ask again.
export async function sendEmail(email: Email): Promise<void> {
  try {
    const key = process.env.RESEND_API_KEY;
    if (!key) return await keepLocally(email, "no RESEND_API_KEY");
    if (!allowed(email.to)) return await keepLocally(email, "address is not on EMAIL_ALLOWLIST");
    const from = process.env.EMAIL_FROM || DEFAULT_FROM;
    const response = await fetch(RESEND_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [email.to], subject: email.subject, text: email.text, html: email.html, headers: email.headers }),
      signal: AbortSignal.timeout(WAIT_MS),
    });
    if (!response.ok) console.error(`[mail] Resend refused the email to ${email.to}: ${response.status} ${await response.text().catch(() => "")}`);
  } catch (error) {
    console.error(`[mail] could not send to ${email.to}`, error);
  }
}
