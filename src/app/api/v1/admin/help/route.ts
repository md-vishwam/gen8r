import { defineRoute } from "@/server/route";
import { helpBoard } from "@/server/services/admin/work";

export const GET = defineRoute({ access: "admin", handler: () => helpBoard() });
