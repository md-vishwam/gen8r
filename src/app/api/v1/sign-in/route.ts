import { signInInput } from "@/core/contracts";
import { requestSignIn } from "@/server/auth/links";
import { defineRoute } from "@/server/route";

export const POST = defineRoute({
  access: "public",
  input: signInInput,
  handler: ({ input, requester }) => requestSignIn(input.email, input.returnTo, requester, input.humanToken),
});
