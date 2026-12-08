import { existsSync } from "node:fs";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import { withStrictSsl } from "../src/core/db";

// Brings a hosted database up to date before the app is built. The in-process
// database migrates itself when it opens, so without a database address this
// does nothing.
async function main() {
  // A copy on a laptop keeps its settings in .env. A host sets them itself.
  if (existsSync(".env")) process.loadEnvFile(".env");
  const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
  if (!url) {
    console.log("No DATABASE_URL set: nothing to migrate.");
    return;
  }
  const pool = new Pool({ connectionString: withStrictSsl(url), max: 1 });
  await migrate(drizzle(pool), { migrationsFolder: "drizzle" });
  await pool.end();
  console.log("Database is up to date.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
