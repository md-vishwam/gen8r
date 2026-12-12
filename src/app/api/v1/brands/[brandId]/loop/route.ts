import { defineRoute } from "@/server/route";
import { loopState } from "@/server/services/loop";

export const GET = defineRoute({ access: ({ brandId }) => brandId, handler: ({ params }) => loopState(params.brandId) });
