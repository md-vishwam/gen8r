import { jpeg } from "@/server/respond";
import { defineRoute } from "@/server/route";
import { lookImage } from "@/server/services/images";
import { brandOfLook } from "@/server/auth/access";

export const GET = defineRoute({ access: ({ lookId }) => brandOfLook(lookId), handler: async ({ params }) => jpeg(await lookImage(params.lookId)) });
