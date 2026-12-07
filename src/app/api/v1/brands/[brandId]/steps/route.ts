import { defineRoute } from "@/server/route";
import { brandSteps } from "@/server/services/plan";

export const GET = defineRoute({ handler: ({ params }) => brandSteps(params.brandId) });
