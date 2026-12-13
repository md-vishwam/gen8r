import { defineRoute } from "@/server/route";
import { viewerOf } from "@/server/services/admin/viewer";

// Whether the person looking is an admin working inside someone else's brand.
export const GET = defineRoute({ access: ({ brandId }) => brandId, handler: ({ params, role }) => viewerOf(params.brandId, role) });
