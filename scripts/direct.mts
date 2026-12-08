// Runs the art director on a brand's own photos without saving anything, and
// writes what it would make as pictures to look at. Needs the database,
// storage and OPENROUTER_API_KEY:   npm run direct -- <brandId> [outFolder]
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { and, eq } from "drizzle-orm";
import { getDb } from "../src/core/db";
import { brands, photos } from "../src/core/schema";
import { directSet } from "../src/engine/director/plan";
import { seeForReal } from "../src/engine/director/see";
import type { PhotoBrief } from "../src/engine/port";
import { slideLook } from "../src/core/lookSvg";
import { renderCaptioned, renderLook } from "../src/engine/render/render";
import { alreadySaid, briefFor } from "../src/server/services/brief";
import { getFile } from "../src/server/storage";

const [brandId, outArg] = process.argv.slice(2);
if (!brandId || !process.env.OPENROUTER_API_KEY) {
  console.error("Give a brand id and set OPENROUTER_API_KEY, e.g. npm run direct -- brd_123");
  process.exit(1);
}
const out = outArg ?? join(process.cwd(), ".data", "director", brandId);
mkdirSync(out, { recursive: true });
const db = await getDb();
const [brand] = await db.select().from(brands).where(eq(brands.id, brandId));
if (!brand) throw new Error(`No brand ${brandId}`);
// Only the columns every version of the database has, so this runs before
// the photo notes column exists; every photo is looked at fresh.
const columns = { id: photos.id, storageKey: photos.storageKey, width: photos.width, height: photos.height };
const rows = await db.select(columns).from(photos).where(and(eq(photos.brandId, brandId), eq(photos.verdict, "usable")));
const bytes = new Map<string, Buffer>();
const briefs: PhotoBrief[] = [];
for (const row of rows) {
  const file = await getFile(row.storageKey);
  if (!file) continue;
  bytes.set(row.id, file);
  const seen = (await seeForReal({ width: row.width, height: row.height, bytes: file })).value;
  const notes = seen.notes;
  console.log(`Photo ${briefs.length + 1}${seen.verdict === "rejected" ? ` (would be rejected: ${seen.rejectReason})` : ""}: ${notes ? `${notes.description} | words fit: ${notes.textRoom} | ${notes.tags.join(", ")}` : "not seen"}`);
  briefs.push({ id: row.id, notes });
}

const started = Date.now();
const drafts = await directSet({ brand: briefFor(brand), photos: briefs, runNumber: 99, said: await alreadySaid(db, brandId) });
console.log(`\nPlanned in ${((Date.now() - started) / 1000).toFixed(1)} s`);
const photoNumber = (id: string) => briefs.findIndex((photo) => photo.id === id) + 1;
for (const [index, draft] of drafts.entries()) {
  console.log(`\n${draft.kind} on photo ${draft.photoIndex + 1}\n  caption: ${draft.caption}`);
  for (const look of draft.looks) console.log(`  ${look.treatment} (${look.placement}, ${look.font}): ${look.label} / ${look.headline} [${look.emphasis}] / ${look.subline}`);
  for (const frame of draft.storyboard ?? []) console.log(`  photo ${photoNumber(frame.photoId)}: ${frame.line}`);
  const lead = bytes.get(briefs[draft.photoIndex].id);
  if (lead && draft.looks[0]) writeFileSync(join(out, `${index + 1}-${draft.kind}-cover.jpg`), await renderLook(lead, draft.looks[0], false));
  for (const [at, frame] of (draft.storyboard ?? []).entries()) {
    const photo = bytes.get(frame.photoId);
    if (!photo) continue;
    const room = briefs.find((brief) => brief.id === frame.photoId)?.notes?.textRoom;
    const picture = draft.kind === "carousel" && draft.looks[0] ? renderLook(photo, slideLook(draft.looks[0], frame.line, room), false) : renderCaptioned(photo, frame.line, "", false);
    writeFileSync(join(out, `${index + 1}-${draft.kind}-${at + 1}.jpg`), await picture);
  }
}
console.log(`\nPictures in ${out}`);
process.exit(0);
