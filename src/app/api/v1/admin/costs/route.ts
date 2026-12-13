import { defineRoute } from "@/server/route";
import { costs } from "@/server/services/admin/work";

export const GET = defineRoute({ access: "admin", handler: () => costs() });
