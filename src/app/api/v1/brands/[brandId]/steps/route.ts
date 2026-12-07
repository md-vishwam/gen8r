import { defineRoute } from "@/server/route";
import { brandSteps } from "@/server/services/plan";

export const GET = defineRoute({ access: ({ brandId }) => brandId, handler: ({ params }) => brandSteps(params.brandId) });
