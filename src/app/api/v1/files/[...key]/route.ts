import { AppError } from "@/core/errors";
import { jpeg } from "@/server/respond";
import { defineRoute } from "@/server/route";
import { getFile } from "@/server/storage";

export const GET = defineRoute({
  handler: async ({ params }) => {
    const bytes = await getFile(params.key);
    if (!bytes) throw new AppError("not_found", "No such file");
    return jpeg(bytes);
  },
});
