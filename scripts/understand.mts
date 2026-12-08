// Runs the real understanding on a website and prints what sign-up would show.
// Needs OPENROUTER_API_KEY.   npm run understand -- rajdecor.com.au ["one line"]
import { understandForReal } from "../src/engine/understand";

const [websiteUrl, oneLine] = process.argv.slice(2);
if (!websiteUrl || !process.env.OPENROUTER_API_KEY) {
  console.error("Give a website and set OPENROUTER_API_KEY, e.g. npm run understand -- rajdecor.com.au");
  process.exit(1);
}
const started = Date.now();
const { value } = await understandForReal({ websiteUrl, oneLine: oneLine ?? null });
console.log(`${value.name} (${value.category}) from ${value.source}, colours ${value.primaryColor} / ${value.accentColor}`);
for (const item of value.understood) console.log(`  [${item.basis}] ${item.label}: ${item.value}`);
console.log(`  Pre-picked: ${JSON.stringify(value.suggested)}`);
console.log(JSON.stringify(value.profile, null, 2));
console.log(`\nUnderstood in ${((Date.now() - started) / 1000).toFixed(1)} s`);
