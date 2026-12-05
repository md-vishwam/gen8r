import { accountInput } from "@/core/contracts";
import { defineRoute } from "@/server/route";
import { createAccount } from "@/server/services/brands";

export const POST = defineRoute({ input: accountInput, handler: ({ params, input }) => createAccount(params.brandId, input.accountEmail) });
