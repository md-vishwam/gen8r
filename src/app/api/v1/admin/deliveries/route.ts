import { defineRoute } from "@/server/route";
import { deliveriesBoard } from "@/server/services/admin/work";

export const GET = defineRoute({ access: "admin", handler: () => deliveriesBoard() });
