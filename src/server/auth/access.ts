import { eq } from "drizzle-orm";
import { getDb } from "@/core/db";
import { AppError } from "@/core/errors";
import { brands, looks, pieces } from "@/core/schema";
import type { Session } from "./session";

export type BrandRole = "owner" | "admin";

// Who may touch a brand: its account, or, before it is kept, the browser that
// started it, and Gen8r's admins. A stranger is told the brand does not
// exist, never that it is someone else's.
export async function requireBrand(session: Session | null, brandId: string): Promise<BrandRole> {
  if (!session) throw new AppError("signed_out", "Sign in to see this");
  const db = await getDb();
  const [brand] = await db.select({ accountId: brands.accountId }).from(brands).where(eq(brands.id, brandId));
  const yours = brand ? (session.accountId ? brand.accountId === session.accountId : session.brandId === brandId && brand.accountId === null) : false;
  if (yours) return "owner";
  if (brand && session.isAdmin) return "admin";
  if (!session.accountId) throw new AppError("signed_out", "Sign in to see this");
  throw new AppError("not_found", "No such brand");
}

// Admin pages answer only to an admin; to anyone else they do not exist.
export function requireAdmin(session: Session | null): void {
  if (!session?.accountId) throw new AppError("signed_out", "Sign in to see this");
  if (!session.isAdmin) throw new AppError("not_found", "Not found");
}

export async function brandOfPiece(pieceId: string): Promise<string> {
  const db = await getDb();
  const [row] = await db.select({ brandId: pieces.brandId }).from(pieces).where(eq(pieces.id, pieceId));
  if (!row) throw new AppError("not_found", "No such post");
  return row.brandId;
}

export async function brandOfLook(lookId: string): Promise<string> {
  const db = await getDb();
  const [row] = await db.select({ brandId: looks.brandId }).from(looks).where(eq(looks.id, lookId));
  if (!row) throw new AppError("not_found", "No such look");
  return row.brandId;
}

// A file a customer can fetch lives under its brand's folder. Anything else is
// the app's own.
export function brandOfFileKey(key: string): string {
  const match = /^brands\/(brd_[a-z0-9]+)\//.exec(key);
  if (!match) throw new AppError("not_found", "No such file");
  return match[1];
}
