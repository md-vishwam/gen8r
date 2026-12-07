// Checks the table definitions against the naming and shape rules, and that
// every field is read somewhere. Run by `npm run check`.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { getTableConfig, type PgTable } from "drizzle-orm/pg-core";
import * as schema from "../src/core/schema";

const SOURCE_ROOT = join(process.cwd(), "src");
const SCHEMA_FILE = join(SOURCE_ROOT, "core", "schema.ts");
// Brands are the tenant. An account sits above the brands it owns.
const ABOVE_TENANT = new Set(["brands", "accounts"]);

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(name) && path !== SCHEMA_FILE ? [path] : [];
  });
}

const source = sourceFiles(SOURCE_ROOT).map((path) => readFileSync(path, "utf8")).join("\n");
const problems: string[] = [];

for (const [exportName, table] of Object.entries(schema)) {
  const config = getTableConfig(table as PgTable);
  const columns = Object.entries(table as unknown as Record<string, { dataType?: string; columnType?: string; notNull?: boolean }>).filter(
    ([, column]) => column && typeof column === "object" && "columnType" in column,
  );
  const keys = columns.map(([key]) => key);
  const at = (message: string) => problems.push(`${config.name}: ${message}`);

  if (!/^[a-z]+(_[a-z]+)*s$/.test(config.name)) at("table names are snake_case and plural");
  if (!keys.includes("id")) at("needs an id");
  if (!keys.includes("createdAt")) at("needs createdAt");
  if (!ABOVE_TENANT.has(config.name) && !keys.includes("brandId")) at("needs brandId, so every row belongs to one brand");

  const references = new Set(config.foreignKeys.flatMap((key) => key.reference().columns.map((column) => column.name)));

  for (const [key, column] of columns) {
    const kind = column.columnType ?? "";
    if (!/^[a-z][a-zA-Z0-9]*$/.test(key)) at(`${key}: field names are camelCase`);
    if (kind === "PgTimestamp" && !key.endsWith("At")) at(`${key}: a moment in time ends in "At"`);
    if (key.endsWith("At") && kind !== "PgTimestamp") at(`${key}: a field ending in "At" is a timestamp`);
    if (kind === "PgBoolean" && !/^(is|has)[A-Z]/.test(key)) at(`${key}: a yes/no field starts with "is" or "has"`);
    if (kind === "PgBoolean" && !column.notNull) at(`${key}: a yes/no field is never empty`);
    if (key.endsWith("Id") && !references.has(key)) at(`${key}: a field ending in "Id" points at a real row (add the reference)`);
    if (!new RegExp(`\\b${key}\\b`).test(source)) at(`${key}: no code reads this field. Remove it or use it`);
  }
  void exportName;
}

if (problems.length > 0) {
  console.error(`Schema check failed:\n${problems.map((line) => `  - ${line}`).join("\n")}`);
  process.exit(1);
}
console.log(`Schema check passed: ${Object.keys(schema).length} tables.`);
