import { defineRoute } from "@/server/route";
import { funnel } from "@/server/services/plan";

export const GET = defineRoute({ handler: () => funnel() });
