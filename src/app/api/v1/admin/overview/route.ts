import { defineRoute } from "@/server/route";
import { overview } from "@/server/services/admin/brands";

export const GET = defineRoute({ access: "admin", handler: () => overview() });
