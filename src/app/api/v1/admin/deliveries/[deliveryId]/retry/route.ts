import { defineRoute } from "@/server/route";
import { retryDelivery } from "@/server/services/admin/work";

export const POST = defineRoute({ access: "admin", handler: ({ params, session }) => retryDelivery(params.deliveryId, session?.accountId ?? "") });
