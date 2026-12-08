import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import type { FileStore } from "./keys";

const ROOT = join(process.cwd(), ".data", "files");

export const diskStore: FileStore = {
  async put(key, bytes) {
    const path = join(ROOT, key);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, bytes);
  },
  async get(key) {
    return readFile(join(ROOT, key)).catch(() => null);
  },
  async removeFolder(prefix) {
    await rm(join(ROOT, prefix), { recursive: true, force: true });
  },
};
