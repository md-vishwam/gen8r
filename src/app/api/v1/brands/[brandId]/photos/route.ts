import { AppError } from "@/core/errors";
import { defineRoute } from "@/server/route";
import { addPhoto, addSamplePhoto, listPhotos } from "@/server/services/photos";

export const GET = defineRoute({ access: ({ brandId }) => brandId, handler: ({ params }) => listPhotos(params.brandId) });

export const POST = defineRoute({
  access: ({ brandId }) => brandId,
  handler: async ({ params, request }) => {
    const form = await request.formData();
    const sampleName = form.get("sampleName");
    if (typeof sampleName === "string") return addSamplePhoto(params.brandId, sampleName);
    const file = form.get("file");
    if (!(file instanceof File)) throw new AppError("invalid_input", "A photo file is needed", "file");
    return addPhoto(params.brandId, file.name, Buffer.from(await file.arrayBuffer()));
  },
});
