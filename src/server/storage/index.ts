import { blobConfigured, blobStore } from "./blob";
import { diskStore } from "./disk";
import { checked, type FileStore } from "./keys";
import { r2Configured, r2SignedLink, r2Store } from "./r2";

// Files are addressed by key, never by path. R2 when its settings are there,
// Vercel's store when the app runs on Vercel, local disk otherwise. Screens
// reach every file through the app, so where it lives never shows.

function store(): FileStore {
  if (r2Configured()) return r2Store;
  if (blobConfigured()) return blobStore;
  return diskStore;
}

export function storeName(): string {
  return r2Configured() ? "R2" : blobConfigured() ? "Vercel Blob" : "local disk";
}

export async function putFile(key: string, bytes: Buffer): Promise<void> {
  await store().put(checked(key), bytes);
}

export async function getFile(key: string): Promise<Buffer | null> {
  return store().get(checked(key));
}

// Removes every file under a folder. The trailing slash is required, so
// "reel-inputs/rnd_1" can never take "reel-inputs/rnd_12" with it.
export async function removeFolder(prefix: string): Promise<void> {
  if (!prefix.endsWith("/")) throw new Error("A folder to remove must end in /");
  await store().removeFolder(checked(prefix));
}

export async function signedLink(key: string, method: "GET" | "PUT", seconds: number): Promise<string> {
  if (!r2Configured()) throw new Error("Short-lived file links need R2");
  return r2SignedLink(checked(key), method, seconds);
}

export function fileUrl(key: string): string {
  return `/api/v1/files/${key}`;
}
