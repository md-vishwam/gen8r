import { defineRoute } from "@/server/route";
import { listPlatforms } from "@/server/services/channels";

export const GET = defineRoute({ access: ({ brandId }) => brandId, handler: async () => listPlatforms() });
