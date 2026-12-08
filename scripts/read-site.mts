// Reads a website the way sign-up will, and prints what was found.
//   npm run read:site -- rajdecor.com.au
import { readSite } from "../src/engine/site/readSite";

const address = process.argv[2];
if (!address) {
  console.error("Give a website, e.g. npm run read:site -- rajdecor.com.au");
  process.exit(1);
}
const started = Date.now();
const reading = await readSite(address);
const { pages, ...rest } = reading;
console.log(JSON.stringify(rest, null, 2));
for (const page of pages) console.log(`\n--- ${page.url} (${page.text.length} characters)\n${page.text.slice(0, 600)}${page.text.length > 600 ? " …" : ""}`);
console.log(`\nRead ${pages.length} pages in ${((Date.now() - started) / 1000).toFixed(1)} s`);
