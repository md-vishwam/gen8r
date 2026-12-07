import { defineRoute } from "@/server/route";
import { finishPhotos } from "@/server/services/photos";

export const POST = defineRoute({ access: ({ brandId }) => brandId, handler: ({ params }) => finishPhotos(params.brandId) });
