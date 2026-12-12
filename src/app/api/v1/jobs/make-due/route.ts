import { defineRoute } from "@/server/route";
import { makeDueSets } from "@/server/services/loop";

// Called by the host's scheduler, about once an hour, with the job secret.
const handler = () => makeDueSets();

export const GET = defineRoute({ access: "job", handler });
export const POST = defineRoute({ access: "job", handler });
