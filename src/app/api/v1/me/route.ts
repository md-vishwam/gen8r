import { defineRoute } from "@/server/route";
import { whoIsSignedIn } from "@/server/services/admin/viewer";

// Who the browser belongs to, so the app can offer the admin pages to admins.
export const GET = defineRoute({ access: "public", handler: ({ session }) => whoIsSignedIn(session) });
