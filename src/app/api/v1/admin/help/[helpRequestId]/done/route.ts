import { defineRoute } from "@/server/route";
import { markHelpDone } from "@/server/services/admin/work";

export const POST = defineRoute({ access: "admin", handler: ({ params, session }) => markHelpDone(params.helpRequestId, session?.accountId ?? "") });
