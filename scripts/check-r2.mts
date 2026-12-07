import { existsSync } from "node:fs";

// Proves the R2 settings work: writes a small file, reads it back and
// compares. Says which setting is wrong when they do not, and never prints a
// key. The file is overwritten on each run, so nothing piles up.

const CHECK_KEY = "checks/storage-check.txt";

async function main() {
  if (existsSync(".env")) process.loadEnvFile(".env");
  const { r2Configured } = await import("../src/server/storage/r2");
  if (!r2Configured()) {
    console.log("No R2 settings found. Add R2_ENDPOINT, R2_BUCKET, R2_ACCESS_KEY_ID and R2_SECRET_ACCESS_KEY to .env.");
    process.exit(1);
  }
  const { r2Store } = await import("../src/server/storage/r2");
  const sent = Buffer.from(`Gen8r storage check ${new Date().toISOString()}\n`);
  await r2Store.put(CHECK_KEY, sent);
  const back = await r2Store.get(CHECK_KEY);
  if (!back || !back.equals(sent)) throw new Error("R2 accepted the file but returned something different");
  console.log(`R2 works: wrote and read back ${CHECK_KEY} in bucket ${process.env.R2_BUCKET}.`);
}

main().catch((error: Error) => {
  const hint = /SignatureDoesNotMatch|InvalidAccessKeyId|401|403/.test(error.message)
    ? "The access key or secret is wrong, or the token cannot use this bucket."
    : /NoSuchBucket|404/.test(error.message)
      ? "The bucket name does not match a bucket on this account."
      : /fetch failed|ENOTFOUND|timeout/i.test(error.message)
        ? "R2 could not be reached. Check R2_ENDPOINT and the internet connection."
        : "";
  console.error(`R2 check failed. ${error.message}${hint ? `\n${hint}` : ""}`);
  process.exit(1);
});
