// Runs the real understanding on a website, the way sign-up does. Needs
// OPENROUTER_API_KEY. First read:  npm run understand -- rajdecor.com.au
// Second pass with the owner's answers (blank skips one):
//   npm run understand -- rajdecor.com.au --refine "Families" "" "Diwali"
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { BusinessUnderstanding } from "../src/engine/port";
import { refineForReal, understandForReal } from "../src/engine/understand";

const [websiteUrl, flag, ...answers] = process.argv.slice(2);
if (!websiteUrl || !process.env.OPENROUTER_API_KEY) {
  console.error("Give a website and set OPENROUTER_API_KEY, e.g. npm run understand -- rajdecor.com.au");
  process.exit(1);
}
const saved = join(process.cwd(), ".data", `understood-${websiteUrl.replace(/[^a-z0-9.]+/gi, "_")}.json`);
const started = Date.now();

if (flag !== "--refine") {
  const { value } = await understandForReal({ websiteUrl, oneLine: null });
  mkdirSync(join(process.cwd(), ".data"), { recursive: true });
  writeFileSync(saved, JSON.stringify(value, null, 2));
  console.log(`${value.name} (${value.category}) from ${value.source}, colours ${value.primaryColor} / ${value.accentColor}`);
  for (const item of value.understood) console.log(`  [${item.basis}] ${item.label}: ${item.value}`);
  console.log(`  Pre-picked: ${JSON.stringify(value.suggested)}`);
  for (const item of value.followUps) console.log(`  ${item.id}. ${item.question}  [${item.options.join(" | ")}]`);
  console.log(JSON.stringify(value.profile, null, 2));
} else {
  const first = JSON.parse(readFileSync(saved, "utf8")) as BusinessUnderstanding;
  const followUps = first.followUps.map((item, index) => ({ ...item, answer: answers[index]?.trim() || null }));
  const choices = { audience: first.suggested.audience, nextAction: first.suggested.nextAction, voice: first.suggested.voice };
  const profile = await refineForReal({ websiteUrl, oneLine: null, understood: first.understood, followUps, choices, profile: first.profile });
  console.log(JSON.stringify(profile, null, 2));
}
console.log(`\nDone in ${((Date.now() - started) / 1000).toFixed(1)} s`);
