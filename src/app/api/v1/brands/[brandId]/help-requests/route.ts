import { helpRequestInput } from "@/core/contracts";
import { defineRoute } from "@/server/route";
import { askForHelp } from "@/server/services/help";

export const POST = defineRoute({ access: ({ brandId }) => brandId, input: helpRequestInput, handler: ({ params, input }) => askForHelp(params.brandId, input) });
