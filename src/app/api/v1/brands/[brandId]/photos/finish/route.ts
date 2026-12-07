import { defineRoute } from "@/server/route";
import { finishPhotos } from "@/server/services/photos";

export const POST = defineRoute({ handler: ({ params }) => finishPhotos(params.brandId) });
