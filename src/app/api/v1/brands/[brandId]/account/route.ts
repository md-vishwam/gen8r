import { keepInput } from "@/core/contracts";
import { requestKeep } from "@/server/auth/links";
import { defineRoute } from "@/server/route";

export const POST = defineRoute({
  access: ({ brandId }) => brandId,
  input: keepInput,
  handler: ({ params, input, requester }) => requestKeep(params.brandId, input.email, requester, input.humanToken),
});
