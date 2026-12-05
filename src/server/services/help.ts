import type { HelpRequestInput } from "@/core/contracts";
import { getDb } from "@/core/db";
import { newId } from "@/core/ids";
import { helpRequests } from "@/core/schema";
import { loadBrand } from "./brands";

export async function askForHelp(brandId: string, input: HelpRequestInput) {
  const db = await getDb();
  await loadBrand(brandId);
  const [row] = await db.insert(helpRequests).values({ id: newId("helpRequest"), brandId, ...input }).returning();
  return row;
}
