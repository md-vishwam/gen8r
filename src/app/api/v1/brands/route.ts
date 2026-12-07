import { startRunInput } from "@/core/contracts";
import { startSession } from "@/server/auth/session";
import { defineRoute } from "@/server/route";
import { startRun } from "@/server/services/brands";

// Someone signed in adds a brand to their account. Anyone else gets a session
// for the brand they just started, kept until they give an email.
export const POST = defineRoute({
  access: "public",
  input: startRunInput,
  handler: async ({ input, session }) => {
    const brand = await startRun(input, session?.accountId ?? null);
    if (!brand.accountId) await startSession({ brandId: brand.id });
    return brand;
  },
});
