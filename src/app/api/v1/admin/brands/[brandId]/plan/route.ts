import { adminPlanInput } from "@/core/admin";
import { defineRoute } from "@/server/route";
import { setPlan } from "@/server/services/admin/brands";

export const PATCH = defineRoute({
  access: "admin",
  input: adminPlanInput,
  handler: ({ params, input, session }) => setPlan(params.brandId, input, session?.accountId ?? ""),
});
