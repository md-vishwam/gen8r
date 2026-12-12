import { randomBytes, timingSafeEqual } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { emailWords } from "@/copy/email";
import { channelNames, numbersText } from "@/copy/names";
import { getDb } from "@/core/db";
import { accounts, brands, pieces } from "@/core/schema";
import { sendEmail } from "./mail";
import { bestPosts } from "./services/results";
import { appUrl } from "./settings";

// Tells the owner a new set is ready, with how their best recent post did.
// Sent only to the account's own address, which signing in proved.

function escape(text: string): string {
  return text.replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`);
}

function listed(items: string[]): string {
  return items.length <= 1 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
}

async function stopKeyFor(brandId: string, current: string | null): Promise<string> {
  if (current) return current;
  const key = randomBytes(18).toString("base64url");
  const db = await getDb();
  await db.update(brands).set({ emailStopKey: key }).where(eq(brands.id, brandId));
  return key;
}

export async function sendReadyEmail(brandId: string, runNumber: number): Promise<void> {
  const db = await getDb();
  const [brand] = await db.select().from(brands).where(eq(brands.id, brandId));
  if (!brand?.accountId || !brand.hasReadyEmails) return;
  const [account] = await db.select({ email: accounts.email }).from(accounts).where(eq(accounts.id, brand.accountId));
  const made = await db.select({ kind: pieces.kind }).from(pieces).where(and(eq(pieces.brandId, brandId), eq(pieces.runNumber, runNumber)));
  if (!account || made.length === 0) return;

  const copy = emailWords.ready;
  const reviewUrl = `${appUrl()}/b/${brandId}/home`;
  const stopQuery = `b=${encodeURIComponent(brandId)}&k=${await stopKeyFor(brandId, brand.emailStopKey)}`;
  const stopUrl = `${appUrl()}/stop-emails?${stopQuery}`;
  // Mail apps show their own unsubscribe button from these, and post to it directly.
  const headers = { "List-Unsubscribe": `<${appUrl()}/api/v1/stop-emails?${stopQuery}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" };
  const intro = copy.intro(listed(made.map((piece) => emailWords.kinds[piece.kind] ?? piece.kind)));
  const [best] = await bestPosts(db, brandId, 1);
  const bestLine = best ? copy.best(best.said, channelNames[best.channel as keyof typeof channelNames] ?? best.channel, numbersText(best.metrics)) : "";

  const text = [intro, "", copy.plainButton, reviewUrl, "", bestLine, best?.permalink ?? "", "", copy.why, copy.plainStop, stopUrl].filter((line, index, all) => line || all[index - 1]).join("\n");
  const html = `<div style="font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;font-size:16px;line-height:22px;color:#000;max-width:480px">
<p style="font-family:Menlo,monospace;font-size:20px;margin:0 0 24px">gen<b style="font-size:24px">8</b>r</p>
<p style="margin:0 0 24px">${escape(intro)}</p>
<p style="margin:0 0 24px"><a href="${escape(reviewUrl)}" style="display:inline-block;background:#000;color:#fff;text-decoration:none;font-weight:700;padding:14px 28px;border-radius:999px">${escape(copy.button)}</a></p>
${best ? `<p style="margin:0 0 24px">${escape(bestLine)}${best.permalink ? ` <a href="${escape(best.permalink)}" style="color:#000">${escape(copy.seeIt)}</a>` : ""}</p>` : ""}
<p style="margin:0;color:#595959;font-size:12px">${escape(copy.why)} <a href="${escape(stopUrl)}" style="color:#595959">${escape(copy.stop)}</a></p>
</div>`;
  await sendEmail({ to: account.email, subject: copy.subject(made.length, brand.name), text, html, headers });
}

// The link in the email turns these emails off and nothing else, so it needs
// no sign-in. A wrong key changes nothing and says nothing about the brand.
export async function stopReadyEmails(brandId: string, key: string): Promise<{ isStopped: true }> {
  const db = await getDb();
  const [brand] = await db.select({ emailStopKey: brands.emailStopKey }).from(brands).where(eq(brands.id, brandId));
  const stored = Buffer.from(brand?.emailStopKey ?? "");
  const given = Buffer.from(key);
  if (stored.length > 0 && stored.length === given.length && timingSafeEqual(stored, given)) await db.update(brands).set({ hasReadyEmails: false }).where(eq(brands.id, brandId));
  return { isStopped: true };
}
