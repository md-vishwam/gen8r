import { del, get, list, put } from "@vercel/blob";
import type { FileStore } from "./keys";

// Vercel's file store, used where the prototype is hosted on Vercel.

type Access = "private" | "public";

const ORDER: Access[] = ["private", "public"];

// A store is made private or public once and cannot be asked which. A read is
// answered under either name, so only a write shows which kind a store is.
let known: Access | null = process.env.BLOB_ACCESS === "public" || process.env.BLOB_ACCESS === "private" ? process.env.BLOB_ACCESS : null;

export function blobConfigured(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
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

async function removeFolder(prefix: string): Promise<void> {
  const { blobs } = await list({ prefix });
  if (blobs.length > 0) await del(blobs.map((blob) => blob.url));
}

export const blobStore: FileStore = { put: putInStore, get: getFromStore, removeFolder };
