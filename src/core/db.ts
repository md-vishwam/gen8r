import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle as hosted } from "drizzle-orm/node-postgres";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { drizzle as inProcess } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { Pool } from "pg";
import * as schema from "./schema";

// One schema, two homes. With DATABASE_URL set the app talks to a hosted
// Postgres. Without it Postgres runs in-process, so local work needs no server.
export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

const OPTIONS = { schema, casing: "snake_case" } as const;

// A host that runs many short-lived copies of the app must keep each copy to
// a few connections, or the database runs out.
const CONNECTIONS_PER_COPY = 3;

// The driver already checks the certificate fully when an address says
// "require", and warns on every start until the address says so itself.
export function withStrictSsl(url: string): string {
  return url.replace(/([?&]sslmode=)require\b/, "$1verify-full");
}

async function open(): Promise<Db> {
  const url = process.env.DATABASE_URL;
  if (url) return hosted(new Pool({ connectionString: withStrictSsl(url), max: CONNECTIONS_PER_COPY }), OPTIONS);

  const dataDir = join(process.cwd(), ".data", "pg");
  mkdirSync(dataDir, { recursive: true });
  const db = inProcess(new PGlite(dataDir), OPTIONS);
  await migrate(db, { migrationsFolder: join(process.cwd(), "drizzle") });
  return db;
}

const held = globalThis as typeof globalThis & { gen8rDb?: Promise<Db> };

export function getDb(): Promise<Db> {
  held.gen8rDb ??= open();
  return held.gen8rDb;
}
