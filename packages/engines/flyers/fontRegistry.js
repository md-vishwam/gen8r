/**
 * fontRegistry.js — resolve a brand's chosen font FAMILY to the TTF/OTF files
 * resvg must be handed to render it (#564).
 *
 * What was expensive in #269 was the fontconfig SCAN (~1s composite → ~4 min on
 * the 1GB OCI box), NOT loading fonts: `fontFiles` is an explicit path list, so
 * naming two files costs a parse each. `loadSystemFonts` stays false forever.
 *
 * A file is a CANDIDATE by FILENAME over a bounded list of dirs: its basename
 * is the family name followed by nothing but a known style token — so
 * `NotoSans-Regular.ttf` is "Noto Sans" while `NotoSansDevanagari-Regular.ttf`
 * (fonts-noto-extra ships hundreds) is not. A candidate COUNTS only when its own
 * name table carries the catalogue spelling exactly (`fontFace`), because resvg
 * matches `font-family` against that name, case-sensitively, and nothing else:
 * a file named `quicksand-700.ttf` whose family reads "Quicksand Light" (every
 * fontsource download did) renders the default font with no error anywhere.
 * A family with no such file on THIS box is neither offered
 * (`availableFontNames`) nor rendered; only the box knows which names are real.
 *
 * Weights come from the same read (OS/2 usWeightClass). A VARIABLE file renders
 * only its default instance in resvg — weight is ignored — so it counts as that
 * one weight, never as the range it advertises.
 */
import { closeSync, openSync, readSync, readdirSync, statSync } from 'fs';
import { join, dirname, extname, basename } from 'path';
import { fileURLToPath } from 'url';
import { FONTS_AVAILABLE } from './fontsAvailable.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
export const BUNDLED_FONT_DIR = join(__dirname, 'fonts');

// `install-fonts-oci.sh` writes Google Fonts to the first path, apt scatters its
// families under the second. FLYER_FONT_DIRS (colon-separated) overrides both.
const DEFAULT_DIRS = [BUNDLED_FONT_DIR, '/usr/share/fonts/truetype/google', '/usr/share/fonts'];

const MAX_DEPTH = 4;
const MAX_FILES = 6000;
// CAPPED because resvg re-parses every `fontFiles` entry on EVERY instance and
// word-wrap builds dozens per flyer. Regular + bold cover the template weights.
const MAX_FILES_PER_FAMILY = 2;

const FONT_EXT = new Set(['.ttf', '.otf']);

// Accepted style suffixes, RANKED: earlier wins when trimming to the cap.
const STYLE_TOKENS = [
  '', 'regular', 'r', '400', 'normal', 'book', 'vf', 'variable',
  'bold', 'b', 'bd', '700',
  'medium', '500', 'semibold', 'demibold', '600',
  'italic', 'i', 'it', 'oblique', '400italic', 'regularitalic', 'italicregular',
  'bolditalic', 'boldit', '700italic', 'bi',
];
const STYLE_RANK = new Map(STYLE_TOKENS.map((t, i) => [t, i]));

const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');

/** Basename minus extension and minus a variable font's `[wght,wdth]` axis list. */
const fileStem = (file) => basename(file, extname(file)).replace(/\[[^\]]*\]/g, '');

function listFontFiles(dirs) {
  const out = [];
  const seen = new Set();
  const walk = (dir, depth) => {
    if (depth > MAX_DEPTH || out.length >= MAX_FILES || seen.has(dir)) return;
    seen.add(dir);
    let entries;
    try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      if (out.length >= MAX_FILES) return;
      const full = join(dir, e.name);
      let isDir = e.isDirectory();
      if (e.isSymbolicLink()) {
        try { isDir = statSync(full).isDirectory(); } catch { continue; }
      }
      if (isDir) walk(full, depth + 1);
      else if (FONT_EXT.has(extname(e.name).toLowerCase())) out.push(full);
    }
  };
  for (const d of dirs) walk(d, 0);
  return out;
}

// ── the face a file really is (name + OS/2 tables, read once per file) ──────
const MAX_TABLES = 64;
const _faceCache = new Map();

function readAt(fd, pos, len) {
  const buf = Buffer.alloc(len);
  const n = readSync(fd, buf, 0, len, pos);
  return n === len ? buf : null;
}

function decodeName(buf, platform) {
  if (platform === 1) return buf.toString('latin1');
  let s = '';
  for (let i = 0; i + 1 < buf.length; i += 2) s += String.fromCharCode(buf.readUInt16BE(i));
  return s;
}

function readFace(file) {
  let fd;
  try {
    fd = openSync(file, 'r');
    const head = readAt(fd, 0, 12);
    if (!head) return null;
    const tag = head.readUInt32BE(0);
    if (tag !== 0x00010000 && tag !== 0x4f54544f /* OTTO */ && tag !== 0x74727565 /* true */) return null;
    const numTables = head.readUInt16BE(4);
    if (!numTables || numTables > MAX_TABLES) return null;
    const dir = readAt(fd, 12, numTables * 16);
    if (!dir) return null;
    const tables = {};
    for (let i = 0; i < numTables; i++) {
      const o = i * 16;
      tables[dir.toString('latin1', o, o + 4)] = { offset: dir.readUInt32BE(o + 8), length: dir.readUInt32BE(o + 12) };
    }
    if (!tables.name || tables.name.length > 1 << 20) return null;
    const name = readAt(fd, tables.name.offset, tables.name.length);
    if (!name) return null;
    const count = name.readUInt16BE(2), strings = name.readUInt16BE(4);
    const byId = { 1: [], 16: [] };
    for (let i = 0; i < count; i++) {
      const r = 6 + i * 12;
      if (r + 12 > name.length) break;
      const platform = name.readUInt16BE(r), id = name.readUInt16BE(r + 6);
      if (!byId[id] || (platform !== 0 && platform !== 1 && platform !== 3)) continue;
      const len = name.readUInt16BE(r + 8), off = strings + name.readUInt16BE(r + 10);
      if (off + len > name.length) continue;
      byId[id].push(decodeName(name.subarray(off, off + len), platform));
    }
    // fontdb's rule: the typographic family when the file has one, else the family.
    const families = [...new Set(byId[16].length ? byId[16] : byId[1])];
    const os2 = tables['OS/2'] ? readAt(fd, tables['OS/2'].offset + 4, 2) : null;
    return { families, weight: os2 ? os2.readUInt16BE(0) : 400, variable: !!tables.fvar };
  } catch {
    return null;
  } finally {
    if (fd !== undefined) try { closeSync(fd); } catch { /* already closed */ }
  }
}

/** { families, weight, variable } from the file's own tables, or null when unreadable. Cached per path. */
export function fontFace(file) {
  if (!_faceCache.has(file)) _faceCache.set(file, readFace(file));
  return _faceCache.get(file);
}

let _index = null;

function buildIndex(dirs) {
  const files = listFontFiles(dirs);
  // Bucketed by normalized family: O(1) lookup, and the trim prefers by rank.
  const byFamily = new Map();
  for (const family of FONTS_AVAILABLE) {
    const key = norm(family);
    const hits = [];
    for (const f of files) {
      const stem = norm(fileStem(f));
      if (!stem.startsWith(key)) continue;
      const rank = STYLE_RANK.get(stem.slice(key.length));
      if (rank === undefined) continue;
      // The file must BE the family to resvg, or naming it renders a fallback.
      if (!fontFace(f)?.families.includes(family)) continue;
      hits.push({ file: f, rank });
    }
    if (!hits.length) continue;
    hits.sort((a, b) => a.rank - b.rank || a.file.localeCompare(b.file));
    byFamily.set(key, { family, files: hits.slice(0, MAX_FILES_PER_FAMILY).map((h) => h.file) });
  }
  return byFamily;
}

function index() {
  if (_index) return _index;
  const dirs = process.env.FLYER_FONT_DIRS
    ? process.env.FLYER_FONT_DIRS.split(':').filter(Boolean)
    : DEFAULT_DIRS;
  _index = buildIndex(dirs);
  const missing = FONTS_AVAILABLE.filter((f) => !_index.has(norm(f)));
  if (missing.length) {
    // Capped: a 40-name line every run is how a real one-font gap gets skimmed.
    const shown = missing.slice(0, 12).join(', ') + (missing.length > 12 ? `, +${missing.length - 12} more` : '');
    console.warn(`[flyerFonts] ${FONTS_AVAILABLE.length - missing.length}/${FONTS_AVAILABLE.length}`
      + ` catalogue fonts found on disk — NOT offered, no file: ${shown}`
      + ' (run scripts/install-fonts-oci.sh on this host)');
  }
  return _index;
}

let _generation = 0;
/** Test hook — drop the cached scan so a fixture dir can be scanned instead. */
export function resetFontIndex() { _index = null; _faceCache.clear(); _generation++; }

/** Bumped by every reset, so caches keyed on resolved files (resvgFontFor) drop with the index. */
export function fontIndexGeneration() { return _generation; }

/** Canonical family + its files, or null (not in the catalogue, or no file here). */
export function resolveFontFamily(name) {
  if (!name || typeof name !== 'string') return null;
  return index().get(norm(name)) || null;
}

/** Catalogue names this host can actually render — what the picker may offer. */
export function availableFontNames() {
  const idx = index();
  return FONTS_AVAILABLE.filter((f) => idx.has(norm(f)));
}

/** Boot-time line so the gap (if any) is logged before a flyer ever needs one. */
export function logFontCatalogueStatus() {
  const n = availableFontNames().length;
  console.log(`[flyerFonts] ${n}/${FONTS_AVAILABLE.length} brand fonts resolvable on this host`);
}

/** Files a font-family stack needs, minus the bundled ones (keeps `widthOf` 2-arg). */
export function filesForStack(stack) {
  const out = [];
  for (const m of String(stack || '').matchAll(/'([^']+)'/g)) {
    const hit = resolveFontFamily(m[1]);
    if (!hit) continue;
    for (const f of hit.files) {
      if (dirname(f) !== BUNDLED_FONT_DIR && !out.includes(f)) out.push(f);
    }
  }
  return out;
}

// Filename tokens that name an UPRIGHT face; an italic is never a weight option.
const UPRIGHT_TOKENS = new Set([
  '', 'regular', 'r', '400', 'normal', 'book', 'vf', 'variable',
  'medium', '500', 'semibold', 'demibold', '600', 'bold', 'b', 'bd', '700',
]);

/**
 * The upright weights a family can really be drawn at here — the files resvg
 * is handed (the capped set, plus every bundled file of the family, which
 * RESVG_FONT always loads), each at the weight its OS/2 table states. A
 * variable file contributes its default instance only. Ascending; null when
 * the family does not resolve. resvg does not synthesise bold, so a weight
 * outside this list renders the nearest face while layout assumes another.
 */
export function familyWeights(name) {
  const hit = resolveFontFamily(name);
  if (!hit) return null;
  const key = norm(hit.family);
  let bundled = [];
  try { bundled = readdirSync(BUNDLED_FONT_DIR).map((f) => join(BUNDLED_FONT_DIR, f)); } catch { /* none */ }
  const out = new Set();
  for (const f of [...hit.files, ...bundled]) {
    const stem = norm(fileStem(f));
    if (!FONT_EXT.has(extname(f).toLowerCase()) || !stem.startsWith(key)) continue;
    if (!UPRIGHT_TOKENS.has(stem.slice(key.length))) continue;
    const face = fontFace(f);
    if (face?.families.includes(hit.family) && face.weight) out.add(face.weight);
  }
  return out.size ? [...out].sort((x, y) => x - y) : null;
}

const warned = new Set();

/** Stack for one slot. Unset/unresolvable returns `fallbackStack` byte-for-byte. */
export function fontStackFor(name, fallbackStack) {
  const wanted = String(name || '').trim();
  if (!wanted) return fallbackStack;
  const hit = resolveFontFamily(wanted);
  if (!hit) {
    if (!warned.has(wanted)) {
      warned.add(wanted);
      console.warn(`[flyerFonts] "${wanted}" has no font file on this host — rendering with ${fallbackStack}`);
    }
    return fallbackStack;
  }
  return `'${hit.family}', ${fallbackStack}`;
}

export const __test = { norm, fileStem, buildIndex, STYLE_TOKENS, MAX_FILES_PER_FAMILY, readFace };
