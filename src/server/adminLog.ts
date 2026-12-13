import { getDb } from "@/core/db";
import { newId } from "@/core/ids";
import { adminActions } from "@/core/schema";

// A change a Gen8r admin made to a customer's brand, kept for that brand's
// admin page so every change made on an owner's behalf can be traced.
export async function noteAdminAction(accountId: string, brandId: string, action: string): Promise<void> {
  const db = await getDb();
  await db.insert(adminActions).values({ id: newId("adminAction"), accountId, brandId, action });
}

// The route an admin called, with the brand and every id taken out, so the
// same change reads the same on every brand: "POST /pieces/:id/publish".
export function routeAction(request: Request): string {
  const path = new URL(request.url).pathname
    .replace(/^\/api\/v1/, "")
    .replace(/^\/brands\/[^/]+/, "")
    .replace(/\/[a-z]{3}_[a-z0-9]+/g, "/:id");
  return `${request.method} ${path || "/"}`;
}
