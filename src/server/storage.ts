import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { get, put } from "@vercel/blob";
import { AppError } from "@/core/errors";

// Files are addressed by key, never by path. On a host that provides object
// storage they live there, because such a host keeps no disk. Otherwise they
// live on local disk. The same three functions serve both.

type Access = "private" | "public";

const ROOT = join(process.cwd(), ".data", "files");
const SAFE_KEY = /^[a-z0-9][a-z0-9_./-]*$/;
const ORDER: Access[] = ["private", "public"];

// A store is made private or public once and cannot be asked which. A read is
// answered under either name, so only a write shows which kind a store is.
let known: Access | null = process.env.BLOB_ACCESS === "public" || process.env.BLOB_ACCESS === "private" ? process.env.BLOB_ACCESS : null;

function inObjectStorage(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
}

function checked(key: string): string {
  if (!SAFE_KEY.test(key) || key.includes("..")) throw new AppError("not_found", "No such file");
  return key;
}

// A refused write tries the other kind before giving up, so a wrong belief
// about the store corrects itself instead of failing every write after it.
async function putInStore(key: string, bytes: Buffer): Promise<void> {
  const order = known ? [known, ...ORDER.filter((access) => access !== known)] : ORDER;
  let failure: unknown = null;
  for (const access of order) {
    try {
      await put(key, bytes, { access, addRandomSuffix: false, allowOverwrite: true });
      known = access;
      return;
    } catch (error) {
      failure = error;
    }
  }
  throw failure;
}

async function getFromStore(key: string): Promise<Buffer | null> {
  for (const access of known ? [known] : ORDER) {
    const found = await get(key, { access }).catch(() => null);
    if (found?.statusCode === 200) return Buffer.from(await new Response(found.stream).arrayBuffer());
  }
  return null;
}

export async function putFile(key: string, bytes: Buffer): Promise<void> {
  if (inObjectStorage()) return putInStore(checked(key), bytes);
  const path = join(ROOT, checked(key));
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, bytes);
}

export async function getFile(key: string): Promise<Buffer | null> {
  if (inObjectStorage()) return getFromStore(checked(key));
  return readFile(join(ROOT, checked(key))).catch(() => null);
}

export function fileUrl(key: string): string {
  return `/api/v1/files/${key}`;
}
