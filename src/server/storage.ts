import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { get, put } from "@vercel/blob";
import { AppError } from "@/core/errors";

// Files are addressed by key, never by path. With BLOB_READ_WRITE_TOKEN set
// they live in object storage, for hosts that keep no disk. Without it they
// live on local disk. The same three functions serve both.

const ROOT = join(process.cwd(), ".data", "files");
const SAFE_KEY = /^[a-z0-9][a-z0-9_./-]*$/;
const ACCESS = process.env.BLOB_ACCESS === "public" ? "public" : "private";

function inObjectStorage(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

function checked(key: string): string {
  if (!SAFE_KEY.test(key) || key.includes("..")) throw new AppError("not_found", "No such file");
  return key;
}

export async function putFile(key: string, bytes: Buffer): Promise<void> {
  if (inObjectStorage()) {
    await put(checked(key), bytes, { access: ACCESS, addRandomSuffix: false, allowOverwrite: true });
    return;
  }
  const path = join(ROOT, checked(key));
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, bytes);
}

export async function getFile(key: string): Promise<Buffer | null> {
  if (inObjectStorage()) {
    const found = await get(checked(key), { access: ACCESS }).catch(() => null);
    if (!found || found.statusCode !== 200) return null;
    return Buffer.from(await new Response(found.stream).arrayBuffer());
  }
  return readFile(join(ROOT, checked(key))).catch(() => null);
}

export function fileUrl(key: string): string {
  return `/api/v1/files/${key}`;
}
