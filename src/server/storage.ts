import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { AppError } from "@/core/errors";

// Files are addressed by key, never by path. Local disk here, object storage
// in the real build, behind these same three functions.

const ROOT = join(process.cwd(), ".data", "files");
const SAFE_KEY = /^[a-z0-9][a-z0-9_./-]*$/;

function pathFor(key: string): string {
  if (!SAFE_KEY.test(key) || key.includes("..")) throw new AppError("not_found", "No such file");
  return join(ROOT, key);
}

export async function putFile(key: string, bytes: Buffer): Promise<void> {
  const path = pathFor(key);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, bytes);
}

export async function getFile(key: string): Promise<Buffer | null> {
  return readFile(pathFor(key)).catch(() => null);
}

export function fileUrl(key: string): string {
  return `/api/v1/files/${key}`;
}
