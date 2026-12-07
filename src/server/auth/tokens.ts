import { createHash, randomBytes } from "node:crypto";

// A token is shown once, to the person it is for. Only its hash is stored, so
// a copy of the database opens no one's account.
const TOKEN_BYTES = 32;

export function hashOf(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function newToken(): { token: string; hash: string } {
  const token = randomBytes(TOKEN_BYTES).toString("base64url");
  return { token, hash: hashOf(token) };
}

export function normalEmail(email: string): string {
  return email.trim().toLowerCase();
}
