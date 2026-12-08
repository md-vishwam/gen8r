// Keeps comments short and about why. History belongs in commits and decision
// records, so a comment that tells a story or cites a ticket fails here.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const ROOTS = ["src", "scripts", "workers"];
const SKIP = [join("src", "components", "ui")];
const MAX_BLOCK_LINES = 5;
const MAX_SHARE = 0.2;
const SHARE_APPLIES_FROM = 25;
const HISTORY = /\b(previously|used to be|no longer|was renamed|we changed|originally)\b/i;
const TICKET = /#\d{2,}/;

function files(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (SKIP.some((skipped) => path.startsWith(skipped))) return [];
    if (statSync(path).isDirectory()) return files(path);
    return /\.(ts|tsx|mjs)$/.test(name) ? [path] : [];
  });
}

const problems = [];
for (const path of ROOTS.flatMap(files)) {
  const lines = readFileSync(path, "utf8").split("\n");
  const code = lines.filter((line) => line.trim() !== "");
  const isComment = (line) => /^\s*(\/\/|\/\*|\*)/.test(line);
  const where = (index) => `${relative(process.cwd(), path)}:${index + 1}`;
  let run = 0;

  lines.forEach((line, index) => {
    if (!isComment(line)) {
      run = 0;
      return;
    }
    run += 1;
    if (run === MAX_BLOCK_LINES + 1) problems.push(`${where(index)} comment runs past ${MAX_BLOCK_LINES} lines. Say why in fewer, or write a decision record.`);
    if (TICKET.test(line)) problems.push(`${where(index)} cites a ticket. Tickets belong in the commit message.`);
    if (HISTORY.test(line)) problems.push(`${where(index)} tells history. Describe what is true now.`);
  });

  const share = code.filter(isComment).length / Math.max(code.length, 1);
  if (code.length >= SHARE_APPLIES_FROM && share > MAX_SHARE) {
    problems.push(`${relative(process.cwd(), path)} is ${Math.round(share * 100)}% comments (limit ${MAX_SHARE * 100}%).`);
  }
}

if (problems.length > 0) {
  console.error(`Comment check failed:\n${problems.map((line) => `  - ${line}`).join("\n")}`);
  process.exit(1);
}
console.log("Comment check passed.");
