import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { renderCarriedOverlay } from "@/engine/carried";
import { png } from "@/server/respond";
import { defineRoute } from "@/server/route";

export const GET = defineRoute({
  access: "dev",
  handler: async () => {
    const photo = await readFile(join(process.cwd(), "public", "samples", "floral-arch.jpg"));
    return png(await renderCarriedOverlay(photo, "Set the scene for the big day", "Styled setups across Sydney"));
  },
});
