import { defineRoute } from "@/server/route";
import { brandDetail } from "@/server/services/admin/brands";

export const GET = defineRoute({ access: "admin", handler: ({ params }) => brandDetail(params.brandId) });
