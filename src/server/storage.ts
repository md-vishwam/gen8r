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

// A store is made private or public once and cannot be asked which. Unless
// BLOB_ACCESS says, the first call tries both and the answer is remembered.
let known: Access | null = process.env.BLOB_ACCESS === "public" || process.env.BLOB_ACCESS === "private" ? process.env.BLOB_ACCESS : null;

function inObjectStorage(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
}

function checked(key: string): string {
  if (!SAFE_KEY.test(key) || key.includes("..")) throw new AppError("not_found", "No such file");
  return key;
}

async function firstThatWorks<T>(run: (access: Access) => Promise<T | null>): Promise<T | null> {
  let failure: unknown = null;
  for (const access of known ? [known] : ORDER) {
    try {
      const result = await run(access);
      if (result !== null) {
        known = access;
        return result;
      }
    } catch (error) {
      failure = error;
    }
  }
  if (failure) throw failure;
  return null;
}

export async function putFile(key: string, bytes: Buffer): Promise<void> {
  if (inObjectStorage()) {
    await firstThatWorks((access) => put(checked(key), bytes, { access, addRandomSuffix: false, allowOverwrite: true }));
    return;
  }
  const path = join(ROOT, checked(key));
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, bytes);
}

export async function getFile(key: string): Promise<Buffer | null> {
  if (inObjectStorage()) {
    const found = await firstThatWorks(async (access) => {
      const result = await get(checked(key), { access });
      return result?.statusCode === 200 ? result : null;
    }).catch(() => null);
    return found ? Buffer.from(await new Response(found.stream).arrayBuffer()) : null;
  }
  return readFile(join(ROOT, checked(key))).catch(() => null);
}

export function fileUrl(key: string): string {
  return `/api/v1/files/${key}`;
}
