import { defineRoute } from "@/server/route";
import { subscribe } from "@/server/services/plan";

export const POST = defineRoute({ handler: ({ params }) => subscribe(params.brandId) });
