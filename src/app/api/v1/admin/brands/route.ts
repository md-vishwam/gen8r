import { defineRoute } from "@/server/route";
import { brandRows } from "@/server/services/admin/brands";

export const GET = defineRoute({ access: "admin", handler: () => brandRows() });
