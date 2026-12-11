import { AppError } from "@/core/errors";
import { defineRoute } from "@/server/route";
import { setLogo } from "@/server/services/brandKit";

export const POST = defineRoute({
  access: ({ brandId }) => brandId,
  handler: async ({ params, request }) => {
    const file = (await request.formData()).get("file");
    if (!(file instanceof File)) throw new AppError("invalid_input", "A logo file is needed", "file");
    return setLogo(params.brandId, Buffer.from(await file.arrayBuffer()));
  },
});
