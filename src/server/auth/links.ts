import { and, count, desc, eq, gt, isNull } from "drizzle-orm";
import { after } from "next/server";
import { getDb, type Db } from "@/core/db";
import { AppError } from "@/core/errors";
import { newId } from "@/core/ids";
import { accounts, brands, signInLinks } from "@/core/schema";
import { sendEmail } from "../mail";
import { loadBrand } from "../services/brands";
import { appUrl } from "../settings";
import { logStep } from "../steps";
import { isAdminEmail } from "./admin";
import { keepEmail, signInEmail } from "./emails";
import { confirmHuman } from "./human";
import { startSession } from "./session";
import { hashOf, newToken, normalEmail } from "./tokens";

const SIGN_IN_MINUTES = 30;
// Keeping is the first email someone gets from us; they may not open it at once.
const KEEP_MINUTES = 24 * 60;
const MINUTE_MS = 60_000;
// Per address, so a mailbox cannot be flooded. Per requester, so addresses
// cannot be tried one after another.
const PER_EMAIL = { most: 3, minutes: 15 };
const PER_REQUESTER = { most: 10, minutes: 60 };
const RETURN_PATH = /^\/(b\/brd_[a-z0-9]+|admin)(\/[a-z0-9_/-]*)?$/;

function since(minutes: number): Date {
  return new Date(Date.now() - minutes * MINUTE_MS);
}

async function recent(db: Db, where: ReturnType<typeof eq>, minutes: number): Promise<number> {
  const [row] = await db.select({ total: count() }).from(signInLinks).where(and(where, gt(signInLinks.createdAt, since(minutes))));
  return row?.total ?? 0;
}

// Throws when the requester has asked too often. Returns false, quietly, when
// the address has: the answer must look the same whether or not it has an account.
async function mayEmail(db: Db, email: string, from: string): Promise<boolean> {
  if ((await recent(db, eq(signInLinks.requestedFrom, from), PER_REQUESTER.minutes)) >= PER_REQUESTER.most) {
    throw new AppError("rate_limited", "Too many links asked for. Try again later.");
  }
  return (await recent(db, eq(signInLinks.email, email), PER_EMAIL.minutes)) < PER_EMAIL.most;
}

function linkUrl(token: string): string {
  return `${appUrl()}/sign-in/link#${token}`;
}

// The same answer for every address, so the form cannot be used to learn who
// has an account. Only an existing account, or an admin, is emailed.
export async function requestSignIn(rawEmail: string, returnTo: string | undefined, from: string, humanToken?: string): Promise<{ sentTo: string }> {
  await confirmHuman(humanToken, from);
  const db = await getDb();
  const email = normalEmail(rawEmail);
  const mayAsk = await mayEmail(db, email, from);
  const [account] = await db.select({ id: accounts.id }).from(accounts).where(eq(accounts.email, email));
  const { token, hash } = newToken();
  await db.insert(signInLinks).values({
    id: hash,
    email,
    returnTo: returnTo && RETURN_PATH.test(returnTo) ? returnTo : null,
    requestedFrom: from,
    expiresAt: new Date(Date.now() + SIGN_IN_MINUTES * MINUTE_MS),
  });
  if ((account || isAdminEmail(email)) && mayAsk) after(() => sendEmail(signInEmail(email, linkUrl(token), SIGN_IN_MINUTES)));
  return { sentTo: email };
}

export async function requestKeep(brandId: string, rawEmail: string, from: string, humanToken?: string): Promise<{ sentTo: string }> {
  await confirmHuman(humanToken, from);
  const db = await getDb();
  const email = normalEmail(rawEmail);
  const brand = await loadBrand(brandId);
  if (brand.accountId) throw new AppError("invalid_input", "These posts are already kept", "email");
  const mayAsk = await mayEmail(db, email, from);
  const { token, hash } = newToken();
  await db.insert(signInLinks).values({
    id: hash,
    email,
    brandId,
    returnTo: `/b/${brandId}/connect`,
    requestedFrom: from,
    expiresAt: new Date(Date.now() + KEEP_MINUTES * MINUTE_MS),
  });
  if (mayAsk) after(() => sendEmail(keepEmail(email, linkUrl(token), KEEP_MINUTES, brand.name)));
  return { sentTo: email };
}

async function accountFor(db: Db, email: string): Promise<string> {
  await db.insert(accounts).values({ id: newId("account"), email }).onConflictDoNothing({ target: accounts.email });
  const [row] = await db.select({ id: accounts.id }).from(accounts).where(eq(accounts.email, email));
  return row.id;
}

// Ties the brand to the account, once. A brand someone else already kept
// cannot be taken by a second link.
async function keep(db: Db, brandId: string, email: string): Promise<string> {
  return db.transaction(async (tx) => {
    const accountId = await accountFor(tx as unknown as Db, email);
    const [kept] = await tx.update(brands).set({ accountId, updatedAt: new Date() }).where(and(eq(brands.id, brandId), isNull(brands.accountId))).returning({ id: brands.id });
    if (kept) {
      await logStep(tx as unknown as Db, brandId, "account_created");
      return accountId;
    }
    const [brand] = await tx.select({ accountId: brands.accountId }).from(brands).where(eq(brands.id, brandId));
    if (brand?.accountId !== accountId) throw new AppError("link_invalid", "This link can no longer be used");
    return accountId;
  });
}

async function homeOf(db: Db, accountId: string): Promise<string> {
  const [latest] = await db.select({ id: brands.id }).from(brands).where(eq(brands.accountId, accountId)).orderBy(desc(brands.updatedAt)).limit(1);
  return latest ? `/b/${latest.id}/home` : "/";
}

// The link is spent in the same statement that checks it, so two taps, or a
// mail scanner and a person, cannot both use it.
export async function confirmLink(token: string): Promise<{ next: string }> {
  const db = await getDb();
  const now = new Date();
  const [link] = await db
    .update(signInLinks)
    .set({ usedAt: now })
    .where(and(eq(signInLinks.id, hashOf(token)), isNull(signInLinks.usedAt), gt(signInLinks.expiresAt, now)))
    .returning();
  if (!link) throw new AppError("link_invalid", "This link has expired or was already used");

  let accountId: string;
  if (link.brandId) {
    accountId = await keep(db, link.brandId, link.email);
  } else {
    const [account] = await db.select({ id: accounts.id }).from(accounts).where(eq(accounts.email, link.email));
    if (!account && !isAdminEmail(link.email)) throw new AppError("link_invalid", "This link has expired or was already used");
    accountId = account?.id ?? (await accountFor(db, link.email));
  }
  await db.update(accounts).set({ lastSignedInAt: now }).where(eq(accounts.id, accountId));
  await startSession({ accountId });
  return { next: link.returnTo ?? (isAdminEmail(link.email) ? "/admin" : await homeOf(db, accountId)) };
}
