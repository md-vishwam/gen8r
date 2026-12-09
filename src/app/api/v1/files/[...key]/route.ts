import { AppError } from "@/core/errors";
import { jpeg, png } from "@/server/respond";
import { defineRoute } from "@/server/route";
import { getFile } from "@/server/storage";
import { brandOfFileKey } from "@/server/auth/access";

export const GET = defineRoute({
  access: ({ key }) => brandOfFileKey(key),
  handler: async ({ params }) => {
    const bytes = await getFile(params.key);
    if (!bytes) throw new AppError("not_found", "No such file");
    return params.key.endsWith(".png") ? png(bytes) : jpeg(bytes);
  },
});
