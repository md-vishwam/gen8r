import { defineRoute } from "@/server/route";
import { postDue } from "@/server/services/posting";

// Sends what is due now, for trying scheduled posts without waiting for the host's scheduler.
export const POST = defineRoute({ access: "dev", handler: () => postDue() });
