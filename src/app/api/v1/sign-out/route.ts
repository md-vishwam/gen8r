import { endSession } from "@/server/auth/session";
import { defineRoute } from "@/server/route";

export const POST = defineRoute({ access: "public", handler: () => endSession() });
