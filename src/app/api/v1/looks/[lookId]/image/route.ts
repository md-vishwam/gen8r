import { jpeg } from "@/server/respond";
import { defineRoute } from "@/server/route";
import { lookImage } from "@/server/services/images";

export const GET = defineRoute({ handler: async ({ params }) => jpeg(await lookImage(params.lookId)) });
