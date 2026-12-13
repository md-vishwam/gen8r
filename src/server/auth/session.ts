import { and, eq, gt } from "drizzle-orm";
import { cookies } from "next/headers";
import { getDb } from "@/core/db";
import { accounts, sessions } from "@/core/schema";
import { isSecureSite } from "../settings";
import { isAdminEmail } from "./admin";
import { hashOf, newToken } from "./tokens";

const SESSION_COOKIE = "gen8r_session";
const DAY_MS = 86_400_000;
const SESSION_DAYS = 30;
// Someone who comes back within a month stays signed in.
const RENEW_WITHIN_DAYS = 7;

export type Session = { id: string; accountId: string | null; brandId: string | null; isAdmin: boolean };

function cookieOptions(expires: Date) {
  return { httpOnly: true, sameSite: "lax" as const, secure: isSecureSite(), path: "/", expires };
}

export async function currentSession(): Promise<Session | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const db = await getDb();
  const [row] = await db
    .select({ id: sessions.id, accountId: sessions.accountId, brandId: sessions.brandId, expiresAt: sessions.expiresAt, email: accounts.email })
    .from(sessions)
    .leftJoin(accounts, eq(accounts.id, sessions.accountId))
    .where(and(eq(sessions.id, hashOf(token)), gt(sessions.expiresAt, new Date())));
  if (!row) return null;
  if (row.expiresAt.getTime() - Date.now() < RENEW_WITHIN_DAYS * DAY_MS) {
    const expiresAt = new Date(Date.now() + SESSION_DAYS * DAY_MS);
    await db.update(sessions).set({ expiresAt }).where(eq(sessions.id, row.id));
    jar.set(SESSION_COOKIE, token, cookieOptions(expiresAt));
  }
  return { id: row.id, accountId: row.accountId, brandId: row.brandId, isAdmin: isAdminEmail(row.email) };
}

// Every start and every sign-in gets a new token and drops the old one, so a
// token seen before someone signed in is worth nothing after.
export async function startSession(owner: { accountId: string } | { brandId: string }): Promise<void> {
  const db = await getDb();
  const jar = await cookies();
  const previous = jar.get(SESSION_COOKIE)?.value;
  if (previous) await db.delete(sessions).where(eq(sessions.id, hashOf(previous)));
  const { token, hash } = newToken();
  const expiresAt = new Date(Date.now() + SESSION_DAYS * DAY_MS);
  await db.insert(sessions).values({
    id: hash,
    accountId: "accountId" in owner ? owner.accountId : null,
    brandId: "brandId" in owner ? owner.brandId : null,
    expiresAt,
  });
  jar.set(SESSION_COOKIE, token, cookieOptions(expiresAt));
}

export async function endSession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) {
    const db = await getDb();
    await db.delete(sessions).where(eq(sessions.id, hashOf(token)));
  }
  jar.delete(SESSION_COOKIE);
}
