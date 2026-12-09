import { defineRoute } from "@/server/route";
import { postDue } from "@/server/services/posting";

// Called every few minutes by the host's scheduler, which sends the job secret.
const handler = () => postDue();

export const GET = defineRoute({ access: "job", handler });
export const POST = defineRoute({ access: "job", handler });
