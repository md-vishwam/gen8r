import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import * as schema from "./schema";

// Postgres running in-process, so the mock needs no database server. The real
// build points the same schema and queries at a hosted Postgres.

function open() {
  const dataDir = join(process.cwd(), ".data", "pg");
  mkdirSync(dataDir, { recursive: true });
  const client = new PGlite(dataDir);
  const db = drizzle(client, { schema, casing: "snake_case" });
  const ready = migrate(db, { migrationsFolder: join(process.cwd(), "drizzle") });
  return { db, ready };
}

type Opened = ReturnType<typeof open>;
const held = globalThis as typeof globalThis & { gen8rDb?: Opened };

export async function getDb() {
  held.gen8rDb ??= open();
  await held.gen8rDb.ready;
  return held.gen8rDb.db;
}

export type Db = Awaited<ReturnType<typeof getDb>>;
