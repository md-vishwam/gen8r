import { eq } from "drizzle-orm";
import type { MeRecord, ViewerRecord } from "@/core/admin";
import { getDb } from "@/core/db";
import { accounts } from "@/core/schema";
import type { BrandRole } from "../../auth/access";
import type { Session } from "../../auth/session";
import { loadBrand } from "../brands";

export async function whoIsSignedIn(session: Session | null): Promise<MeRecord> {
  if (!session?.accountId) return { email: null, isAdmin: false };
  const db = await getDb();
  const [account] = await db.select({ email: accounts.email }).from(accounts).where(eq(accounts.id, session.accountId));
  return { email: account?.email ?? null, isAdmin: session.isAdmin };
}

export async function viewerOf(brandId: string, role: BrandRole | null): Promise<ViewerRecord> {
  const brand = await loadBrand(brandId);
  return { isAdminViewing: role === "admin", brandName: brand.name };
}
