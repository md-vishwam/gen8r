import { AppError } from "@/core/errors";

// A key is the only way a file is named, so every store checks it the same way.
const SAFE_KEY = /^[a-z0-9][a-z0-9_./-]*$/;

const TYPES: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", mp4: "video/mp4", txt: "text/plain" };

export function checked(key: string): string {
  if (!SAFE_KEY.test(key) || key.includes("..")) throw new AppError("not_found", "No such file");
  return key;
}

export function contentType(key: string): string {
  return TYPES[key.split(".").pop() ?? ""] ?? "application/octet-stream";
}

export type FileStore = {
  put(key: string, bytes: Buffer): Promise<void>;
  get(key: string): Promise<Buffer | null>;
  removeFolder(prefix: string): Promise<void>;
};
