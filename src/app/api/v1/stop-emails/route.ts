import { defineRoute } from "@/server/route";
import { stopReadyEmails } from "@/server/readyEmail";

// Reads the brand and key from the address, because a mail app's one-click
// unsubscribe posts to the link as it is, with a form body of its own.
export const POST = defineRoute({
  access: "public",
  handler: ({ request }) => {
    const query = new URL(request.url).searchParams;
    return stopReadyEmails(query.get("b") ?? "", query.get("k") ?? "");
  },
});
