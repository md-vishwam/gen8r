import { normalEmail } from "./tokens";

// Gen8r's own people, named by email in ADMIN_EMAILS (comma separated). An
// admin signs in like an owner and may open every brand.
export function isAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  const admins = (process.env.ADMIN_EMAILS ?? "").split(",").map(normalEmail).filter(Boolean);
  return admins.includes(normalEmail(email));
}
