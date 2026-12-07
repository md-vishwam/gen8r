import { confirmLinkInput } from "@/core/contracts";
import { confirmLink } from "@/server/auth/links";
import { defineRoute } from "@/server/route";

export const POST = defineRoute({ access: "public", input: confirmLinkInput, handler: ({ input }) => confirmLink(input.token) });
