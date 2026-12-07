/**
 * templateRenderer.js — the 5 photo-first flyer templates (#269 redesign).
 *
 * Replaces the old per-style `createTextOverlay` branches. Each template is a
 * distinct DESIGNED layout on an UNTOUCHED hero (no brightness lift / scrim /
 * crop) — legibility comes from placement + zone-aware font color + a glyph
 * halo, never from disturbing the photo (the JU lesson, GH #269).
 *
 * Internal enum key → template (NO DB migration; keys are preserved):
 *   editorial → News     (chip + one flowing headline, bottom-left)
 *   feature   → Feature  (kicker + big centered headline that fills the frame)
 *   headline  → Quote    (Forbes-style pull-quote low-left + attribution)
 *   event     → Event    (photo + a themed card holding title + facts + CTA)
 *   fullbleed → Brief     (text-forward on a light ground + small image, no photo bleed)
 *
 * Type + color are CURATED, not the brand kit (SMB kits are weak — make them
 * look better than their site). Fonts are BUNDLED (src/flyers/fonts/*.ttf) and
 * loaded explicitly so the look renders identically on the OCI box. The brand
 * `accent` is used for chips/CTA/card when it's set + readable, else a curated
 * default. Font color is white+dark-halo by default, flipping to dark+light-halo
 * when the pixels under the text favour it, judged by the zone's worst patch and
 * not its mean; the halo strengthens as that worst case falls (`pickInk`, #673).
 */
import sharp from 'sharp';
import { Resvg } from '@resvg/resvg-js';
import { readdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import {
  AFFILIATION_MAX_LINES, AFFILIATION_MAX_LINES_MANUAL, AFFILIATION_MAX_CHARS, affiliationSegments,
} from './affiliation.js';
import { filesForStack, fontIndexGeneration, fontStackFor } from './fontRegistry.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const FONT_DIR = join(__dirname, 'fonts');
// Load the bundled TTFs (Instrument Serif + DM Sans 400/500/700). These are the
// ONLY fonts that render: the system-font scan below is OFF whenever this list is
// non-empty, and it is only ever enabled if the bundled files go missing. Do NOT
// "correct" `loadSystemFonts` to true — see the PERF block below.
const FONT_FILES = (() => {
  try { return readdirSync(FONT_DIR).filter((f) => f.endsWith('.ttf')).map((f) => join(FONT_DIR, f)); }
  catch { return []; }
})();
// PERF (prod): loadSystemFonts triggers a full fontconfig scan on EVERY Resvg
// instance — and word-wrap does dozens of measure-renders per flyer, so on the
// OCI box that turned a ~1s composite into minutes and blocked the event loop.
// The bundled TTFs cover every family the templates use, so scan nothing.
// Defensive: only fall back to a system scan if the bundled files are missing.
const RESVG_FONT = { fontFiles: FONT_FILES, loadSystemFonts: FONT_FILES.length === 0, defaultFontFamily: 'DM Sans' };

// #269 DEBUG tracing. Enable with DEBUG=true (or 1) in .env + `pm2 restart
// gen8r-bot`, then: `pm2 logs gen8r-bot | grep '\[flyerRender\]'`. Off = silent.
const DEBUG = process.env.DEBUG === 'true' || process.env.DEBUG === '1';
const dbg = (...a) => { if (DEBUG) console.log('[flyerRender]', ...a); };
if (DEBUG) console.log(`[flyerRender] init: ${FONT_FILES.length} bundled font files, loadSystemFonts=${RESVG_FONT.loadSystemFonts}`);
// per-render resvg text-measurement counters (the perf hot-spot) — DEBUG only.
let __measures = 0, __measureMs = 0;

const W = 1080, H = 1080;
// Defaults AND the tail of every brand stack: a brand font is PREPENDED, never
// swapped in, so the bundled files cover glyphs it lacks.
const SERIF = "'Instrument Serif', Georgia, serif";
const SANS = "'DM Sans', Helvetica, sans-serif";

// #564 — the brand's two chosen families resolved to real files here. An unset
// or unresolvable choice yields the default stack byte-for-byte.
function fontStacksFor(brand) {
  const f = brand?.branding?.fonts || {};
  return { serif: fontStackFor(f.headline, SERIF), sans: fontStackFor(f.body, SANS) };
}
// resvg re-reads `fontFiles` per instance and widthOf builds dozens per flyer,
// so memoise the per-stack list. Keys are bounded by the catalogue.
// Emptied when the registry re-indexes (`fontIndexGeneration`), or a family
// re-resolved from another dir would keep its old files.
const resvgFontCache = new Map();
let resvgFontCacheGen = -1;
function resvgFontFor(stack) {
  const gen = fontIndexGeneration();
  if (gen !== resvgFontCacheGen) { resvgFontCache.clear(); resvgFontCacheGen = gen; }
  const key = String(stack || '');
  const hit = resvgFontCache.get(key);
  if (hit) return hit;
  const extra = filesForStack(key);
  const opt = extra.length ? { ...RESVG_FONT, fontFiles: [...FONT_FILES, ...extra] } : RESVG_FONT;
  resvgFontCache.set(key, opt);
  return opt;
}
const CAP = 0.78; // baseline offset factor from a line's box-top for cap text

// curated fallback accent used ONLY when the brand accent is missing/invalid (#323).
const CURATED_ACCENT = '#B85C0A';
const NAVY = '#16233b';

export const STYLE_TO_TEMPLATE = {
  editorial: 'news',
  feature: 'feature',
  headline: 'quote',
  event: 'event',
  fullbleed: 'brief',
};

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function svgToPng(svg, font = RESVG_FONT) {
  return new Resvg(svg, {
    fitTo: { mode: 'width', value: W }, font, background: 'rgba(0,0,0,0)',
  }).render().asPng();
}

// ── text measurement (resvg glyph bbox — NO rasterization) ───────────────────
// The old path rendered a 6000x500 PNG + a Sharp .trim() PER measurement (~3s
// each on the 1GB box → 100s+ Brief renders, 20 measures). getBBox returns the
// tight glyph extent in ~ms without ever rasterizing. bbox props are
// non-enumerable (JSON shows {}), but direct .width access works.
async function widthOf(text, opts) {
  if (!text) return 0;
  const t0 = DEBUG ? Date.now() : 0;
  const { size, family, weight = 700, italic = false, letterSpacing = 0 } = opts;
  const svg = `<svg width="6000" height="500" xmlns="http://www.w3.org/2000/svg"><text x="10" y="250" font-family="${family}" font-size="${size}" font-weight="${weight}" font-style="${italic ? 'italic' : 'normal'}" letter-spacing="${letterSpacing}">${esc(text)}</text></svg>`;
  let width = 0;
  try {
    const bbox = new Resvg(svg, { font: resvgFontFor(family), background: 'rgba(0,0,0,0)' }).getBBox();
    width = bbox ? Math.ceil(bbox.width) : 0;
  } catch { width = 0; }
  if (DEBUG) { __measures++; __measureMs += Date.now() - t0; }
  return width;
}
async function wrap(text, opts, maxWidth) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  const lines = []; let cur = '';
  for (const w of words) {
    const trial = cur ? `${cur} ${w}` : w;
    if ((await widthOf(trial, opts)) > maxWidth && cur) { lines.push(cur); cur = w; }
    else cur = trial;
  }
  if (cur) lines.push(cur);
  return lines.length ? lines : [''];
}
// `wrap`, then the narrowest width that keeps the same line count, so the lines
// come out even rather than full-full-orphan. Never more lines than `wrap`.
async function wrapBalanced(text, opts, maxWidth) {
  const greedy = await wrap(text, opts, maxWidth);
  if (greedy.length < 2) return greedy;
  let lo = Math.floor(maxWidth / greedy.length), hi = maxWidth, best = greedy;
  while (hi - lo > 4) {
    const mid = Math.floor((lo + hi) / 2);
    const trial = await wrap(text, opts, mid);
    if (trial.length <= greedy.length) { best = trial; hi = mid; } else lo = mid;
  }
  return best;
}

// ── hero handling (never brightened/cropped; cover-fit only) ─────────────────
async function coverHero(buf) {
  return sharp(buf).resize(W, H, { fit: 'cover', position: 'centre' }).png().toBuffer();
}
// Reframe: zoom in + take a vertical window so the subject moves OUT of the
// template's text zone (vpos high → keep the lower part → subject rises;
// vpos low → keep the upper part → subject drops).
async function coverHeroLift(buf, zoom = 1.3, vpos = 0.9) {
  const zw = Math.round(W * zoom), zh = Math.round(H * zoom);
  const big = await sharp(buf).resize(zw, zh, { fit: 'cover', position: 'centre' }).toBuffer();
  return sharp(big).extract({ left: Math.round((zw - W) / 2), top: Math.round((zh - H) * vpos), width: W, height: H }).png().toBuffer();
}
// Given a vision subject bbox (1080-canvas coords) + the chosen style, decide
// whether/how to reframe the hero so the subject clears the text / Event card.
// Returns { zoom, vpos } or null (no reframe). Only over-photo templates reframe;
// Brief's photo is a small inset so it's exempt.
export function reframePlan(style, subjectBox) {
  if (!subjectBox || typeof subjectBox.y !== 'number') return null;
  const t = STYLE_TO_TEMPLATE[style];
  const bot = subjectBox.y + subjectBox.h, cy = subjectBox.y + subjectBox.h / 2;
  // Event no longer crops to dodge the card — renderEvent moves the CARD instead
  // (top/bottom by subject). Only News/Quote still reframe the photo.
  if (t === 'news'  && bot > 720) return { zoom: 1.26, vpos: 0.9 };   // headline is low → lift subject
  if (t === 'quote' && bot > 680) return { zoom: 1.26, vpos: 0.9 };   // pull-quote now sits LOW → lift a low subject clear of it
  if (t === 'feature' && cy > 340 && cy < 780) return { zoom: 1.28, vpos: 0.85 }; // centered headline → drop subject lower
  return null;
}

// ── luminance helpers (read-only; nothing written back to the photo) ─────────
// cw/ch default to the 1080 flyer canvas; the post-overlay renderer (#383)
// passes the hero's NATIVE dimensions so the clamp lines up with a non-square
// image. Backward-compatible: existing flyer callers omit them.
//
// MATERIALISE THE ZONE BEFORE MEASURING IT (#673). `sharp(buf).extract(…).stats()`
// reads the INPUT image and silently drops the queued extract (sharp 0.34.5), so
// until #673 every "zone-aware" ink was picked from the WHOLE picture's mean. AI
// heroes reserve a calm band and hid it; a customer's own photograph does not.
// The region is read as raw pixels and measured here instead.
const _srgbLin = (() => {
  const t = new Float64Array(256);
  for (let i = 0; i < 256; i++) { const c = i / 255; t[i] = c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }
  return t;
})();
// WCAG relative luminance (linear light) of a '#rrggbb' — the contrast-ratio scale.
const wcagLum = (hex) => { const { r, g, b } = hexRgb(hex); return 0.2126 * _srgbLin[r] + 0.7152 * _srgbLin[g] + 0.0722 * _srgbLin[b]; };
// Pixels are read every `step` in each axis so a whole-canvas zone costs the same
// as a strip; a percentile over ~100k samples does not move with the stride.
const ZONE_MAX_SAMPLES = 100_000;
const ZONE_BINS = 1024;
/**
 * Luminance distribution of the pixels under a text zone.
 * `mean` is the gamma-encoded luma mean (0..1) — the scale the old thresholds
 * were written on. `p10`/`p90` are WCAG linear luminance percentiles, the
 * darkest and brightest patches the text will actually cross. `stdev` is the
 * mean per-channel std-dev in 0..255, the "busyness" `zoneDetail` reports.
 * Null when the zone is empty or unreadable.
 */
async function zoneStats(coverBuf, { x, y, w, h }, cw = W, ch = H) {
  try {
    const left = Math.max(0, x | 0), top = Math.max(0, y | 0);
    const width = Math.min(cw - left, (w | 0) - (left - (x | 0)));
    const height = Math.min(ch - top, (h | 0) - (top - (y | 0)));
    if (!(width > 0 && height > 0)) return null;
    const { data, info } = await sharp(coverBuf)
      .extract({ left, top, width, height }).removeAlpha().raw()
      .toBuffer({ resolveWithObject: true });
    const n = info.channels;
    const step = Math.max(1, Math.ceil(Math.sqrt((info.width * info.height) / ZONE_MAX_SAMPLES)));
    const hist = new Uint32Array(ZONE_BINS);
    let count = 0, luma = 0;
    const sum = [0, 0, 0], sq = [0, 0, 0];
    for (let py = 0; py < info.height; py += step) {
      for (let px = 0; px < info.width; px += step) {
        const i = (py * info.width + px) * n;
        const r = data[i], g = n >= 3 ? data[i + 1] : r, b = n >= 3 ? data[i + 2] : r;
        luma += 0.2126 * r + 0.7152 * g + 0.0722 * b;
        sum[0] += r; sum[1] += g; sum[2] += b; sq[0] += r * r; sq[1] += g * g; sq[2] += b * b;
        const L = 0.2126 * _srgbLin[r] + 0.7152 * _srgbLin[g] + 0.0722 * _srgbLin[b];
        hist[Math.min(ZONE_BINS - 1, Math.floor(L * ZONE_BINS))]++;
        count++;
      }
    }
    if (!count) return null;
    const pct = (q) => {
      const target = q * count; let acc = 0;
      for (let k = 0; k < ZONE_BINS; k++) { acc += hist[k]; if (acc >= target) return (k + 0.5) / ZONE_BINS; }
      return 1;
    };
    const stdev = [0, 1, 2].map((c) => Math.sqrt(Math.max(0, sq[c] / count - (sum[c] / count) ** 2)))
      .reduce((a, b) => a + b, 0) / 3;
    return { mean: luma / count / 255, p10: pct(0.10), p90: pct(0.90), stdev };
  } catch (err) {
    // A zone that HAS pixels but would not read: the ink falls back blind, so say so.
    console.warn('[flyerRender] zone unreadable — ink falls back to white at full halo:',
      JSON.stringify({ x, y, w, h, cw, ch }), err?.message || err);
    return null;
  }
}
async function zoneLuminance(coverBuf, zone, cw = W, ch = H) {
  const s = await zoneStats(coverBuf, zone, cw, ch);
  return s ? s.mean : 0.3;
}
// "Busyness" of a zone = mean per-channel std-dev (higher = more detail/subjects,
// lower = calmer/emptier). Used to place the Event card over the CALMER half when
// there's no vision subject box.
async function zoneDetail(coverBuf, zone) {
  const s = await zoneStats(coverBuf, zone);
  return s ? s.stdev : 0;
}
// zone-aware ink: white text + dark halo on normal/dark zones; flip to dark text
// + light halo only when the zone is genuinely bright.
// ── Shared brand treatments — SAME across all 5 templates ────────────────────
// CTA = a solid accent (brand-colour) pill; text auto-contrasts (dark on a light
// accent, white on a dark one). Brand name = accent text with a dark halo so it
// reads over the photo. Keep these central so no template re-invents the look.
const ctaTextOn = (accent) => (relLum(accent) > 0.62 ? '#16233b' : '#ffffff');
// The 4 explicit corners that place a LOGO image (Event/Feature). 'default'/null =
// no logo (brand name/kicker shows); 'hidden' = no signature at all.
const LOGO_CORNERS = new Set(['top-left', 'top-right', 'bottom-left', 'bottom-right']);
// ── ink + halo from the zone's WORST patch (#673) ───────────────────────────
// A mean hides a busy zone: half white, half black averages to a mid-grey that
// "suits" white ink, which then sits on the white half. So each ink is scored by
// its contrast against the patch that is worst for IT — white against the
// zone's bright end (p90), dark against its dark end (p10) — and the halo grows
// as that worst case falls, because the halo is then what carries the glyph.
// Ink choice and halo strength only: still no scrim, lift or crop (CLAUDE.md).
const LIGHT_INK = '#ffffff';
const DARK_INK = '#1c1a17';
// White stays the house default: dark ink must beat it by DARK_INK_BIAS. The
// bias is set so a uniform GREY zone flips at the same luma the pre-#673 rule did
// (mean > 0.62). A flat saturated colour is judged on WCAG luminance, not luma, so
// bright greens/cyans at luma 0.53–0.62 now take dark ink — always the higher
// contrast of the two (swept over the RGB cube: the worst such flip is 6.5:1 dark
// against 2.0:1 white).
const DARK_INK_FLIP_LUMA = 0.62;
// …and the preference fades as the zone gets busier: once its own bright and dark
// ends differ by DARK_INK_BIAS_GONE_AT:1, neither ink is safe and dark needs only
// DARK_INK_BIAS_FLOOR over white (the halo carries the rest). Measured on
// raj-decor's photographs (#673): with the bias kept at full strength, a brand
// name over red-and-white cloth took white at 1.34:1 over dark at 2.97:1.
const DARK_INK_BIAS_GONE_AT = 3;
// The floor keeps a coin-flip with the house default: on a sunlit/shadowed zone
// both inks sit near 1:1 and a 2% edge (1.00 vs 1.02) is noise, not a reason to
// change the look — on Feature it also swapped the dark text scrim for a 50%
// white one over the photo. 1.15 keeps every flip measured on raj-decor's
// photographs (all ≥1.6×; the cloth above is 2.2×).
const DARK_INK_BIAS_FLOOR = 1.15;
// The halo is at its base when the chosen ink's worst case is WCAG AA for body
// text (4.5:1) and at full strength by 1.5:1, where the fill alone is lost.
const HALO_BASE_AT = 4.5, HALO_FULL_AT = 1.5;
const HALO_INK = {
  light: { rgb: '0,0,0', base: 0.55, full: 0.88 },       // dark halo behind light ink
  dark: { rgb: '255,255,255', base: 0.62, full: 0.9 },   // light halo behind dark ink
};
// Stroke width multiplier at full strength (call sites keep their own base widths).
const HALO_WIDTH_FULL = 2;
const contrastL = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
// The ink's contrast against the zone patch worst for it. An ink whose luminance
// sits INSIDE the zone's p10..p90 band matches some of the pixels it crosses, so
// its worst case is 1:1 (a brand red over a mostly red zone). Otherwise the
// nearer end of the band is the worst patch. No fixed light/dark split: an
// override colour can be anywhere between black and white.
function worstContrast(inkL, stats) {
  if (inkL >= stats.p10 && inkL <= stats.p90) return 1;
  return Math.min(contrastL(inkL, stats.p10), contrastL(inkL, stats.p90));
}
function haloFor(inkHex, worst) {
  const t = Math.max(0, Math.min(1, (HALO_BASE_AT - worst) / (HALO_BASE_AT - HALO_FULL_AT)));
  const h = relLum(inkHex) > 0.5 ? HALO_INK.light : HALO_INK.dark;
  const a = Math.round((h.base + (h.full - h.base) * t) * 100) / 100;
  return { halo: `rgba(${h.rgb},${a})`, haloScale: Math.round((1 + (HALO_WIDTH_FULL - 1) * t) * 100) / 100 };
}
let _inkModel = null;
function inkModel() {
  if (_inkModel) return _inkModel;
  const lightL = wcagLum(LIGHT_INK), darkL = wcagLum(DARK_INK);
  const flatL = _srgbLin[Math.round(DARK_INK_FLIP_LUMA * 255)];
  _inkModel = { lightL, darkL, bias: contrastL(darkL, flatL) / contrastL(lightL, flatL) };
  return _inkModel;
}
/**
 * The ink decision for one zone, from its stats. Pure, so the rule is testable
 * without pixels. → { fill, halo, haloScale, contrast } where `contrast` is the
 * chosen ink's worst-case ratio against the zone (null when the zone was
 * unreadable). A customer `fontColor` ('#rrggbb') is kept as the fill; only its
 * halo is decided here.
 */
function inkForStats(stats, fontColor = null) {
  const { lightL, darkL, bias } = inkModel();
  const override = HEX6(fontColor) ? normHex(fontColor) : null;
  // Unreadable zone → we cannot know the ground: the house white (or the
  // customer's colour) at FULL halo.
  if (!stats) { const fill = override || LIGHT_INK; return { fill, ...haloFor(fill, HALO_FULL_AT), contrast: null }; }
  if (override) {
    const c = worstContrast(wcagLum(override), stats);
    return { fill: override, ...haloFor(override, c), contrast: Math.round(c * 100) / 100 };
  }
  const s = stats;
  const light = worstContrast(lightL, s), dark = worstContrast(darkL, s);
  const busy = Math.max(0, Math.min(1, (contrastL(s.p10, s.p90) - 1) / (DARK_INK_BIAS_GONE_AT - 1)));
  const fill = dark > light * (bias - (bias - DARK_INK_BIAS_FLOOR) * busy) ? DARK_INK : LIGHT_INK;
  const contrast = fill === DARK_INK ? dark : light;
  return { fill, ...haloFor(fill, contrast), contrast: Math.round(contrast * 100) / 100 };
}
async function pickInk(coverBuf, zone, cw = W, ch = H) {
  const stats = await zoneStats(coverBuf, zone, cw, ch);
  const ink = inkForStats(stats);
  if (DEBUG) dbg(`ink ${JSON.stringify({ zone, cw, ch, stats, ...ink })}`);
  return ink;
}
// A stroke-halo attribute set for an ink from `inkFor`/`pickInk`: `sw` is the
// call site's base width, widened by the ink's haloScale on a hard zone.
const inkHalo = (ink, sw = 4) => HALO(ink.fill, ink.halo, Math.round(sw * (ink.haloScale || 1) * 100) / 100);
// The SOFT alternative to `inkHalo`, for type set large over a photograph (the
// post overlay): a blurred shadow/glow under the glyphs instead of a hard
// outline, which at headline size reads as a meme caption. Same measurement,
// same ramp shape: faint (depth only) once the chosen ink's worst case clears
// SHADOW_NONE_AT, full by HALO_FULL_AT; an unread zone (contrast null) is full.
// `size` is the font size, so the blur scales with the type. → { defs, attr }
// for the <defs> and the <text>/<g>. Flyers keep the stroke halo.
const SHADOW_NONE_AT = 7;
const SHADOW = { min: 0.28, max: 0.8, blurMin: 0.045, blurMax: 0.11, spreadMax: 0.025 };
// `minStrength` (0..1) floors the ramp: a thin Regular-only display face has
// little stroke of its own to hold a bright or busy zone, so the caller asks
// for more shadow than the measurement alone would give.
function inkShadow(ink, { size, id = 'inkShadow', minStrength = 0 }) {
  const c = ink?.contrast;
  const measured = c == null ? 1 : Math.max(0, Math.min(1, (SHADOW_NONE_AT - c) / (SHADOW_NONE_AT - HALO_FULL_AT)));
  const t = Math.max(measured, Math.max(0, Math.min(1, minStrength)));
  const fill = ink?.fill || LIGHT_INK;
  const rgb = relLum(fill) > 0.5 ? HALO_INK.light.rgb : HALO_INK.dark.rgb;
  const r2 = (n) => Math.round(n * 100) / 100;
  const a = r2(SHADOW.min + (SHADOW.max - SHADOW.min) * t);
  const blur = r2(size * (SHADOW.blurMin + (SHADOW.blurMax - SHADOW.blurMin) * t));
  const spread = r2(size * SHADOW.spreadMax * t);
  const src = spread >= 0.5
    ? `<feMorphology in="SourceAlpha" operator="dilate" radius="${spread}"/><feGaussianBlur stdDeviation="${blur}"/>`
    : `<feGaussianBlur in="SourceAlpha" stdDeviation="${blur}"/>`;
  const defs = `<filter id="${id}" x="-25%" y="-60%" width="150%" height="220%" color-interpolation-filters="sRGB">${src}`
    + `<feOffset dy="${r2(size * 0.03)}" result="b"/><feFlood flood-color="rgb(${rgb})" flood-opacity="${a}"/>`
    + '<feComposite in2="b" operator="in" result="s"/><feMerge><feMergeNode in="s"/><feMergeNode in="SourceGraphic"/></feMerge></filter>';
  return { defs, attr: `fill="${fill}" filter="url(#${id})"`, strength: r2(t) };
}
const HEX6 = (v) => typeof v === 'string' && /^#?[0-9a-f]{6}$/i.test(v.replace('#', ''));
const normHex = (v) => (v.startsWith('#') ? v : `#${v}`);
const relLum = (hex) => { const { r, g, b } = hexRgb(hex); return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255; };
// blend a→b by t (0..1); used to derive muted inks that track a base colour but
// pull toward the background so they always keep directional contrast on it.
const _cl = (n) => Math.max(0, Math.min(255, Math.round(n)));
const mixHex = (a, b, t) => { const A = hexRgb(a), B = hexRgb(b); const h = (k) => _cl(A[k] + (B[k] - A[k]) * t).toString(16).padStart(2, '0'); return `#${h('r')}${h('g')}${h('b')}`; };
const contrastRatio = (a, b) => { const l1 = relLum(a), l2 = relLum(b), hi = Math.max(l1, l2), lo = Math.min(l1, l2); return (hi + 0.05) / (lo + 0.05); };
// Keep a colour's hue but nudge its luminance toward black/white until it clears
// a contrast floor on `bg` — so a brand accent that's near-invisible on the chosen
// background becomes a deeper/lighter shade of ITSELF, never a swap to neutral ink.
// Floor is intentionally low (brand identity beats strict contrast on a stylised
// label); it only rescues genuinely unreadable accent-on-similar-bg combos.
const ensureOnBg = (fg, bg, min) => {
  if (contrastRatio(fg, bg) >= min) return fg;
  const target = relLum(bg) > 0.45 ? '#000000' : '#ffffff';
  for (let t = 0.15; t <= 1.0001; t += 0.15) { const c = mixHex(fg, target, t); if (contrastRatio(c, bg) >= min) return c; }
  return target;
};
// A customer-chosen font color overrides the auto pick; the halo auto-contrasts
// against it (dark halo behind light text, light halo behind dark) so it stays
// legible on the photo. Falls back to the zone-aware auto ink when no override.
// The customer's colour is kept as chosen; only its halo answers the zone.
// The post overlay's ink: `inkForStats`, minus the house lean to white on a
// LIGHT zone. Flyers keep that lean (it is their look, carried by a stroke
// halo); a large headline with only a soft shadow over a pale ceiling at the
// white/dark threshold reads washed out, so there the better worst case wins.
// Zone mean luma (sRGB 0..1) at/above which the lean is dropped. Above mid-grey on
// purpose: on a mid-tone zone (~0.54) dark ink with a light glow read muddier than
// white with a dark one; the pale ceiling that prompted this measures 0.62.
const OVERLAY_LIGHT_ZONE = 0.58;
function overlayInkForStats(stats, fontColor = null) {
  const base = inkForStats(stats, fontColor);
  if (HEX6(fontColor) || !stats || stats.mean < OVERLAY_LIGHT_ZONE || base.fill !== LIGHT_INK) return base;
  const { lightL, darkL } = inkModel();
  const dark = worstContrast(darkL, stats);
  if (dark < worstContrast(lightL, stats)) return base;
  return { fill: DARK_INK, ...haloFor(DARK_INK, dark), contrast: Math.round(dark * 100) / 100 };
}
async function overlayInkFor(coverBuf, zone, fontColor, cw = W, ch = H) {
  return overlayInkForStats(await zoneStats(coverBuf, zone, cw, ch), fontColor);
}
async function inkFor(coverBuf, zone, fontColor, cw = W, ch = H) {
  if (HEX6(fontColor)) {
    return inkForStats(await zoneStats(coverBuf, zone, cw, ch), fontColor);
  }
  return pickInk(coverBuf, zone, cw, ch);
}
// Adaptive text scrim: a soft elliptical plate behind an on-photo text block so
// the halo stroke isn't the only thing carrying legibility on a bright/busy hero.
// Dark plate under light text, light plate under dark text; opacity scales with
// the zone's luminance so a hero that's already legible gets barely any (or none,
// when it returns ''). `id` must be unique within the composed SVG. Returns the
// <defs>+<ellipse> string, ready to drop in before the text.
async function textScrim(coverBuf, zone, fill, id = 'sc') {
  const zLum = await zoneLuminance(coverBuf, zone);
  const light = relLum(fill) > 0.5;
  const op = light
    ? Math.max(0, Math.min(0.62, (zLum - 0.20) / 0.55 * 0.62))
    : Math.max(0.12, Math.min(0.5, (0.95 - zLum) / 0.45 * 0.5));
  if (op <= 0.03) return '';
  const rgb = light ? '0,0,0' : '255,255,255';
  const cx = zone.x + zone.w / 2, cy = zone.y + zone.h / 2;
  const rx = Math.min(W * 0.56, zone.w / 2 + 90), ry = zone.h / 2 + 72;
  return `<radialGradient id="${id}" cx="50%" cy="50%" r="50%">`
    + `<stop offset="0%" stop-color="rgba(${rgb},${op.toFixed(3)})"/>`
    + `<stop offset="58%" stop-color="rgba(${rgb},${(op * 0.85).toFixed(3)})"/>`
    + `<stop offset="100%" stop-color="rgba(${rgb},0)"/></radialGradient>`
    + `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="url(#${id})"/>`;
}
// Logo / brand-stamp placement → { v:'top'|'bottom', h:'left'|'right' } | null(hidden).
// Drives the customer "logo placement" control: 4 corners + hidden. Legacy
// 'left'/'right' map to the bottom corners; default is bottom-right.
function stampPlacement(logoPosition) {
  if (logoPosition === 'hidden') return null;
  const map = {
    'top-left': { v: 'top', h: 'left' },
    'top-right': { v: 'top', h: 'right' },
    'bottom-left': { v: 'bottom', h: 'left' },
    'bottom-right': { v: 'bottom', h: 'right' },
    left: { v: 'bottom', h: 'left' },   // legacy alias
    right: { v: 'bottom', h: 'right' },  // legacy alias
  };
  return map[logoPosition] || { v: 'bottom', h: 'right' };
}

// #332 — build the white logo badge so it HUGS the logo's true aspect ratio.
// The logo is fit into the reserved corner using the box's WIDTH but a taller
// height budget (`tallH`, default ≈ box.h + 32). A genuinely wide wordmark is
// width-bound → lands at the short-strip height and renders as before; anything
// squarer than ~box.w:tallH grows TALLER to use the space, so a square/semi-wide
// mark (e.g. JJM's 1.83 logo) renders at a presentable size instead of tiny. The
// white pill then shrinks to hug the rendered logo, aligned to the box's OUTER
// corner (hAlign/vAlign) so it hugs the flyer edge and never drifts toward the
// centre text. Returns the badge `<rect>` SVG + the sharp composite for the logo
// image (caller pushes it after the overlay).
//
// The plate exists to give a TRANSPARENT logo a ground. An opaque logo (a
// coloured square tile, a JPEG) brought its own, and a white frame round it
// only double-frames it (owner's call, on raj-decor's purple square). So an
// opaque logo is drawn with NO plate, at the same size and position, its
// corners rounded to the plate's radius so it still reads as finished. Decided
// on the DECODED pixels, never the file type: a PNG may be fully opaque, and an
// SVG is rasterised by the resize first and measured the same way.
const LOGO_ALPHA_SOLID = 250;          // a pixel at or above this alpha is opaque
const LOGO_TRANSPARENT_SHARE = 0.01;   // more than this share below it keeps the plate
// A rounded-square "app icon" or a round badge is an opaque SHAPE whose corners
// are clear: it is not see-through, and a plate round it is the double frame
// again (rendered side by side: a disc on a white square read as a framed
// sticker; bare, it read as the brand's badge on dark and light photos). So
// only pixels INSIDE the logo's inscribed ellipse count, shrunk to
// LOGO_ELLIPSE_SCALE of its half-axes so the disc's own anti-aliased rim stays
// out. Clear share inside it, at 256 / 96 / 48px: rounded tile at 15/25/35%
// radius and a full disc 0% at every size; ring 70–73%; a mark on a
// transparent 10% margin 16–17%; a tile with a round cut-out 10–11%. At the
// full ellipse the disc's rim alone was 0.9 / 2.4 / 4.8% — the scale is what
// stops a small round logo picking up a plate.
const LOGO_ELLIPSE_SCALE = 0.96;

/**
 * Whether a decoded (resized, rasterised) logo has meaningful transparency
 * inside its inscribed ellipse (LOGO_ELLIPSE_SCALE).
 */
async function logoHasTransparency(png) {
  const meta = await sharp(png).metadata();
  if (!meta.hasAlpha) return false;
  const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h, channels } = info;
  const rx = (w / 2) * LOGO_ELLIPSE_SCALE, ry = (h / 2) * LOGO_ELLIPSE_SCALE;
  let clear = 0, counted = 0;
  for (let y = 0; y < h; y++) {
    const ny = (y + 0.5 - h / 2) / ry;
    for (let x = 0; x < w; x++) {
      const nx = (x + 0.5 - w / 2) / rx;
      if (nx * nx + ny * ny > 1) continue;
      counted++;
      if (data[(y * w + x) * channels + 3] < LOGO_ALPHA_SOLID) clear++;
    }
  }
  return clear / Math.max(1, counted) > LOGO_TRANSPARENT_SHARE;
}

/** The logo with its corners rounded to `radius` (clamped to half its short side). */
async function roundLogoCorners(png, w, h, radius) {
  const r = Math.max(0, Math.min(radius, Math.floor(Math.min(w, h) / 2)));
  if (!r) return png;
  const mask = Buffer.from(`<svg width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg"><rect width="${w}" height="${h}" rx="${r}" fill="#fff"/></svg>`);
  return sharp(png).ensureAlpha().composite([{ input: mask, blend: 'dest-in' }]).png().toBuffer();
}

//
// `bare` ({ w, h }) is for a caller whose corner furniture the logo must line up
// with when it has no plate (the carousel photo slide's numeral pill): the
// unplated logo is then fit inside w×h and pinned to the box's OUTER corner
// rather than inset where the plate would have held it.
async function logoBadge({ logoBuffer, box, hAlign, vAlign, inset, radius = 12, bg = '#fff', tallH = null, bare = null }) {
  const fitW = Math.max(1, box.w - 2 * inset.x);
  const fitH = Math.max(1, (tallH || box.h + 32) - 2 * inset.y);
  const lb = await sharp(logoBuffer).resize({ width: fitW, height: fitH, fit: 'inside' }).toBuffer();
  const lm = await sharp(lb).metadata();
  const bw = Math.min(box.w, Math.round(lm.width + 2 * inset.x));
  const bh = Math.round(lm.height + 2 * inset.y); // may exceed box.h for a squarer/tall logo
  const bx = hAlign === 'left' ? box.x : (box.x + box.w - bw);
  const by = vAlign === 'top' ? box.y
    : vAlign === 'bottom' ? (box.y + box.h - bh)
      : Math.round(box.y + (box.h - bh) / 2); // grow symmetrically around the box centre-line
  const left = Math.round(bx + (bw - lm.width) / 2), top = Math.round(by + (bh - lm.height) / 2);
  if (!(await logoHasTransparency(lb))) {
    if (bare) {
      const fb = await sharp(logoBuffer).resize({ width: Math.max(1, bare.w), height: Math.max(1, bare.h), fit: 'inside' }).toBuffer();
      const fm = await sharp(fb).metadata();
      const fx = hAlign === 'left' ? box.x : (box.x + box.w - fm.width);
      const fy = vAlign === 'top' ? box.y
        : vAlign === 'bottom' ? (box.y + box.h - fm.height)
          : Math.round(box.y + (box.h - fm.height) / 2);
      return { badgeSvg: '', comp: { input: await roundLogoCorners(fb, fm.width, fm.height, radius), left: fx, top: fy }, plated: false };
    }
    return { badgeSvg: '', comp: { input: await roundLogoCorners(lb, lm.width, lm.height, radius), left, top }, plated: false };
  }
  const badgeSvg = `<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="${radius}" fill="${bg}"/>`;
  return { badgeSvg, comp: { input: lb, left, top }, plated: true };
}
const HALO = (fill, halo, sw = 4) => `fill="${fill}" stroke="${halo}" stroke-width="${sw}" paint-order="stroke"`;

// average tone of the hero, darkened → a card color "themed from the flyer"
async function themedDark(coverBuf) {
  try {
    const { channels } = await sharp(coverBuf).stats();
    const [r, g, b] = channels.map((c) => c.mean);
    const k = 0.26; // pull toward a deep, readable card
    const hx = (v) => Math.round(Math.max(10, Math.min(90, v * k))).toString(16).padStart(2, '0');
    return `#${hx(r)}${hx(g)}${hx(b)}`;
  } catch { return NAVY; }
}

// #323 — preserve the brand accent as-is. Every consumer either auto-contrasts
// its text on the accent pill (ctaTextOn: dark on a light accent, white on a
// dark one) or nudges the accent for contrast (ensureOnBg), so even a bright
// accent (e.g. a yellow #FFCC00) now renders as the brand colour with legible
// ink instead of being swapped to the curated brown. CURATED_ACCENT is used
// ONLY when the accent is missing/invalid.
function readableAccent(brandAccent) {
  if (!brandAccent || typeof brandAccent !== 'string' || !/^#?[0-9a-f]{6}$/i.test(brandAccent.replace('#', ''))) return CURATED_ACCENT;
  return `#${brandAccent.replace('#', '')}`;
}
const hexRgb = (h) => { h = String(h).replace('#', ''); return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16) }; };

function firstName(full) { return String(full || '').trim().split(/\s+/)[0] || ''; }
function cleanUrl(u) { return String(u || '').replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/$/, ''); }
// #314 — Event-flyer price. The `price` question is now numeric, so a bare
// number reaches the structured `price` field: 0 → "Free"; otherwise prefix the
// currency symbol (no brand currency is configured today → default "$") and add
// thousands separators. Legacy / free-text prices ("$25 per person", "Free
// entry") aren't purely numeric → returned unchanged.
function formatFlyerPrice(v, symbol = '$') {
  const s = String(v ?? '').trim();
  if (!s) return '';
  if (!/^\d+(\.\d+)?$/.test(s)) return s;      // free-text / already-formatted → as-is
  const n = Number(s);
  if (n === 0) return 'Free';
  const num = Number.isInteger(n) ? n.toLocaleString('en-US') : n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${symbol}${num}`;
}

// ── CTA pill + bottom-row layout (#746) ─────────────────────────────────────
// The button text is customer-typed (any 4 words, 40+ characters), so a pill
// sized only to its text reached the logo, the brand name and Brief's contact
// block. Each template's bottom row is laid out here from MEASURED widths: the
// pill gets the room left between the canvas margin and the nearest block
// (CTA_GAP clear of it), and a CTA wider than that room steps the font down
// once, then breaks onto two lines inside a taller pill. When even two lines
// will not fit beside the row's other blocks (a long brand name beside a
// bottom-left logo, a long register URL), the pill takes its OWN line above the
// row at full width rather than becoming a one-word-per-line tower. The words
// are never cut. A CTA that fits at the template's own size lays out exactly
// as before. Pure of rendering (fonts are measured, nothing is drawn), so the
// no-overlap contract is tested on real coordinates.
const CTA_GAP = 24;
const CTA_STEP = 4;      // the one font step before wrapping
const CTA_PAD_Y = 14;    // vertical padding of a two-line pill
const CTA_ROW_GAP = 16;  // a pill on its own line sits this far above the row
const CTA_COMPACT_PAD_Y = 6; // a compact two-line pill keeps the one-line height

/** The best two-line split of `words` (narrowest widest line), or null. */
async function splitTwoLines(words, opts, textMax) {
  let best = null;
  for (let k = 1; k < words.length; k++) {
    const lines = [words.slice(0, k).join(' '), words.slice(k).join(' ')];
    const tw = Math.max(await widthOf(lines[0], opts), await widthOf(lines[1], opts));
    if (tw <= textMax && (!best || tw < best.tw)) best = { lines, tw };
  }
  return best;
}

/**
 * Fit the CTA into a pill no wider than `maxW`. Returns
 * { size, lines, lh, w, h } — w/h are the pill's box; lines its text rows.
 * `strict`: null instead of overflowing or taking a 3rd line (the caller then
 * moves the pill to its own line). `compact`: a two-line pill keeps the
 * one-line height `h` (smaller type, tighter padding) — Brief's last step
 * before giving up its closing note.
 */
async function fitCtaPill(cta, { size, family, padX, h, maxW, strict = false, compact = false }) {
  const opts = (s) => ({ size: s, family, weight: 700 });
  const textMax = maxW - 2 * padX;
  const shaped = (s, lines, tw, padY = CTA_PAD_Y) => {
    const lh = Math.round(s * 1.2);
    const ph = lines.length === 1 ? h : Math.max(h, lines.length * lh + 2 * padY);
    return { size: s, lines, lh, w: tw + 2 * padX, h: ph };
  };
  for (const s of [size, size - CTA_STEP]) {
    const tw = await widthOf(cta, opts(s));
    if (tw <= textMax) return shaped(s, [cta], tw);
  }
  const words = cta.split(/\s+/).filter(Boolean);
  const twoSizes = [size - CTA_STEP, size - CTA_STEP - 2, size - CTA_STEP - 4]
    .filter((s) => !compact || 2 * Math.round(s * 1.2) + 2 * CTA_COMPACT_PAD_Y <= h);
  for (const s of twoSizes) {
    const two = await splitTwoLines(words, opts(s), textMax);
    if (two) return shaped(s, two.lines, two.tw, compact ? (h - 2 * Math.round(s * 1.2)) / 2 : CTA_PAD_Y);
  }
  if (strict) return null;
  // Full width and still no two-line fit (a single very long word): overflow
  // is preferred to cutting the customer's text.
  const s = size - CTA_STEP - 4;
  const lines = await wrap(cta, opts(s), textMax);
  let tw = 0;
  for (const ln of lines) tw = Math.max(tw, await widthOf(ln, opts(s)));
  return shaped(s, lines, tw);
}

/**
 * The pill in its row when it fits there in ≤2 lines, else on its own line
 * above the row (`rowTop` = the row's highest block), left at `M`, full width.
 * `place(pill)` gives the in-row { x, y }.
 */
async function rowOrOwnLine(cta, { M, rowMaxW, rowTop, place, ...pillOpts }) {
  const inRow = await fitCtaPill(cta, { ...pillOpts, maxW: rowMaxW, strict: true });
  if (inRow) return { ...inRow, ...place(inRow), ownLine: false };
  const pill = await fitCtaPill(cta, { ...pillOpts, maxW: W - 2 * M });
  return { ...pill, x: M, y: rowTop - CTA_ROW_GAP - pill.h, ownLine: true };
}

/** The pill's SVG at its laid-out box (`p` from a footer layout). */
function ctaPillSvg(p, { fill, ink, family }) {
  const first = p.y + p.h / 2 - ((p.lines.length - 1) * p.lh) / 2 + Math.round(p.size * 0.36);
  return `<rect x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}" rx="${Math.min(32, p.h / 2)}" fill="${fill}"/>`
    + p.lines.map((ln, i) => `<text x="${p.x + p.w / 2}" y="${first + i * p.lh}" text-anchor="middle" font-family="${family}" font-size="${p.size}" font-weight="700" fill="${ink}">${esc(ln)}</text>`).join('');
}

/** Box of a 38px serif brand-name stamp drawn at baseline `by`. */
function brandTextBox(x, by, w) { return { x, y: by - 30, w, h: 38 }; }

/**
 * Event's brand name, bounded to `maxW`: 38px, one step down, then two lines
 * right-aligned (last baseline stays on the row). Never cut.
 * Returns { size, lines, lh, w, baselines } for a block ending at `lastBase`.
 */
async function fitBrandName(label, { family, maxW, lastBase }) {
  const opts = (s) => ({ size: s, family, weight: 700, letterSpacing: 1.5 });
  const done = (size, lines, w) => {
    const lh = Math.round(size * 1.1);
    const baselines = lines.map((_, i) => lastBase - (lines.length - 1 - i) * lh);
    return { size, lines, lh, w, baselines };
  };
  for (const s of [38, 34]) {
    const w = await widthOf(label, opts(s));
    if (w <= maxW) return done(s, [label], w);
  }
  const two = await splitTwoLines(label.split(/\s+/).filter(Boolean), opts(34), maxW);
  if (two) return done(34, two.lines, two.tw);
  const lines = await wrap(label, opts(30), maxW);
  let w = 0;
  for (const ln of lines) w = Math.max(w, await widthOf(ln, opts(30)));
  return done(30, lines, w);
}

/**
 * Bottom-row layout for the News / Quote / Feature / Event / Brief templates.
 * Every box is { x, y, w, h } in canvas px; absent blocks are null.
 *   news / quote: { cta, logo, brand }
 *   feature:      { cta, logo }
 *   event:        { cta, logo, brand, rightEdge, stamp, top, nameOverlapsLogo }
 *                 (stamp needs `price`; `top` is the footer's highest point)
 *   brief:        { cta, contact }   (`compact`: see fitCtaPill)
 * cta.ownLine is true when the pill moved above its row.
 */
export async function layoutFlyerFooter(template, {
  cta = 'Learn More', brandName = '', logoPosition = null, hasLogo = false,
  price = '', contact = '', register = '', compact = false, fonts = { serif: SERIF, sans: SANS },
} = {}) {
  const { serif, sans } = fonts;
  // A logo plate may grow past its box for a squarer mark (logoBadge tallH):
  // ±16 when centred on the row, +32 upward when bottom-aligned.
  if (template === 'news' || template === 'quote') {
    const M = 56, CTA_H = 64;
    const LGW = template === 'news' ? 212 : 200, LGH = 60;
    const rowCY = template === 'news' ? H - M - 32 : H - M - CTA_H + CTA_H / 2;
    const place = stampPlacement(logoPosition);
    const logoOn = template === 'news'
      ? (hasLogo && !!place)
      : (hasLogo && !!place && (LOGO_CORNERS.has(logoPosition) || logoPosition === 'left' || logoPosition === 'right'));
    let logo = null, brand = null;
    if (place && logoOn) {
      logo = { x: place.h === 'left' ? M : (W - M - LGW), y: place.v === 'top' ? M : Math.round(rowCY - LGH / 2), w: LGW, h: LGH };
    } else if (place) {
      const label = template === 'quote' ? (brandName || '').toUpperCase() : brandName;
      const bw = await widthOf(label, { size: 38, family: serif, weight: 700, letterSpacing: template === 'quote' ? 1.5 : 0 });
      const by = place.v === 'top' ? (M + 40) : (rowCY + 12);
      brand = brandTextBox(place.h === 'left' ? M : (W - M - bw), by, bw);
    }
    const bottomBlock = place && place.v === 'bottom' ? (logo || brand) : null;
    const blockLeft = bottomBlock && place.h === 'left';
    const rowMaxW = !bottomBlock ? W - 2 * M
      : blockLeft ? (W - M) - (bottomBlock.x + bottomBlock.w + CTA_GAP)
        : (bottomBlock.x - CTA_GAP) - M;
    const bottom = Math.round(rowCY - CTA_H / 2) + CTA_H;
    const rowTop = Math.min(bottom - CTA_H, logo && place.v === 'bottom' ? logo.y - 16 : Infinity, bottomBlock === brand && brand ? brand.y : Infinity);
    const pill = await rowOrOwnLine(cta, {
      M, rowMaxW, rowTop, size: 28, family: sans, padX: 40, h: CTA_H,
      place: (p) => ({ x: blockLeft ? (W - M - p.w) : M, y: bottom - p.h }),
    });
    return { cta: pill, logo, brand };
  }
  if (template === 'feature') {
    const logoM = 56, LGW = 200, LGH = 64, M = 56, CTA_H = 64, CTA_Y = 946;
    const placeLogo = LOGO_CORNERS.has(logoPosition) && hasLogo;
    const logo = placeLogo
      ? { x: logoPosition.endsWith('left') ? logoM : (W - logoM - LGW), y: logoPosition.startsWith('top') ? logoM : (H - logoM - LGH), w: LGW, h: LGH }
      : null;
    const bottomLogo = logo && logoPosition.startsWith('bottom');
    // The pill is centred, so a bottom logo in EITHER corner bounds both sides.
    // A taller pill stays centred on the row (and so on a bottom logo plate).
    const rowMaxW = bottomLogo ? W - 2 * (logoM + LGW + CTA_GAP) : W - 2 * M;
    const pill = await rowOrOwnLine(cta, {
      M, rowMaxW, rowTop: bottomLogo ? logo.y - 32 : CTA_Y, size: 28, family: sans, padX: 40, h: CTA_H,
      place: (p) => ({ x: (W - p.w) / 2, y: CTA_Y + CTA_H / 2 - p.h / 2 }),
    });
    if (pill.ownLine) pill.x = (W - pill.w) / 2;   // centred, as the template is
    return { cta: pill, logo };
  }
  if (template === 'event') {
    const M = 56, CTA_H = 64, LGW = 200, LGH = 64, LGM = 56;
    const rowCY = H - M - 34;
    const placeLogo = LOGO_CORNERS.has(logoPosition) && hasLogo;
    const logo = placeLogo
      ? { x: logoPosition.endsWith('left') ? M : (W - M - LGW), y: logoPosition.startsWith('top') ? LGM : Math.round(rowCY - LGH / 2), w: LGW, h: LGH }
      : null;
    const logoBL = placeLogo && logoPosition === 'bottom-left';
    const nameOverlapsLogo = placeLogo && logoPosition === 'bottom-right';
    const brandUpper = (brandName || '').toUpperCase();
    // A bottom-left logo takes the pill's corner: the row starts after it.
    const rowLeft = logoBL ? (logo.x + logo.w + CTA_GAP) : M;
    let brand = null, rightEdge;
    if (nameOverlapsLogo) rightEdge = W - M - LGW;
    else {
      // The brand name is bounded too: it never reaches back under the logo.
      const fit = await fitBrandName(brandUpper, { family: serif, maxW: (W - M) - rowLeft, lastBase: rowCY + 12 });
      rightEdge = W - M - fit.w;
      const top = fit.baselines[0] - Math.round(fit.size * 0.8);
      brand = { x: rightEdge, y: top, w: fit.w, h: fit.baselines[fit.baselines.length - 1] + Math.round(fit.size * 0.22) - top, ...fit };
    }
    const ctaBottom = Math.round(rowCY - CTA_H / 2) + CTA_H;
    const rowTop = Math.min(ctaBottom - CTA_H, brand ? brand.y : Infinity, logo && !logoPosition.startsWith('top') ? logo.y - 16 : Infinity);
    const pillAt = (rowMaxW) => rowOrOwnLine(cta, {
      M, rowMaxW, rowTop, size: 28, family: sans, padX: 40, h: CTA_H,
      place: (p) => ({ x: rowLeft, y: ctaBottom - p.h }),
    });
    let pill = await pillAt(rightEdge - CTA_GAP - rowLeft);
    let stamp = null;
    if (price) {
      const sfs = 30;
      const pw = await widthOf(price, { size: sfs, family: sans, weight: 700 });
      const stampFor = (p) => ({
        sfs,
        ...placePriceStamp({
          ctaLeft: p.x, ctaRight: p.x + p.w, rightEdge: p.ownLine ? W - M : rightEdge,
          ctaTop: p.y, rowCY: p.ownLine ? p.y + p.h / 2 : rowCY, bw: pw + 46, bh: 60,
        }),
      });
      stamp = stampFor(pill);
      // A stamp stuck on an in-row pill can still reach a tall (two-line) brand
      // name: then the pill takes its own line, which lifts the stamp clear.
      const reach = stamp.cx + stamp.halfX, low = stamp.cy + stamp.halfY;
      if (!pill.ownLine && brand && reach > brand.x - STAMP_GAP && low > brand.y) {
        pill = await pillAt(0);
        stamp = stampFor(pill);
      }
      // Beside an own-line pill the tilted stamp is taller than the pill: lift
      // both so the stamp, too, clears the row below.
      const over = pill.ownLine ? (stamp.cy + stamp.halfY) - (rowTop - CTA_ROW_GAP / 2) : 0;
      if (over > 0) { pill = { ...pill, y: pill.y - over }; stamp = { ...stamp, cy: stamp.cy - over }; }
    }
    const top = Math.min(pill.y, brand ? brand.y : Infinity, stamp ? stamp.cy - stamp.halfY : Infinity);
    return { cta: pill, logo, brand, rightEdge, stamp, nameOverlapsLogo, top };
  }
  if (template === 'brief') {
    const M = 75, CTA_H = 62, CTA_Y = H - M - CTA_H;
    // Right-hand block: contact and/or register, right-aligned at W - M. The
    // pill gets everything left of the block's ACTUAL measured width.
    const rows = [];
    if (register && contact) rows.push(['CONTACT', contact, 19], ['REGISTER', register, 21]);
    else if (register || contact) rows.push([register ? 'REGISTER' : 'CONTACT', register || contact, 23]);
    let cw = 0;
    for (const [label, value, size] of rows) {
      cw = Math.max(cw,
        await widthOf(label, { size: 15, family: sans, weight: 700, letterSpacing: 1.5 }),
        await widthOf(value, { size, family: sans, weight: 600 }));
    }
    const contactBox = rows.length ? { x: W - M - cw, y: CTA_Y - 14, w: cw, h: CTA_H + 20 } : null;
    const pill = await rowOrOwnLine(cta, {
      M, rowMaxW: (contactBox ? contactBox.x - CTA_GAP : W - M) - M, rowTop: contactBox ? contactBox.y : CTA_Y,
      size: 27, family: sans, padX: 38, h: CTA_H, compact,
      place: (p) => ({ x: M, y: CTA_Y + CTA_H - p.h }),
    });
    return { cta: pill, contact: contactBox };
  }
  throw new Error(`layoutFlyerFooter: unknown template ${template}`);
}

/**
 * Brief's footer and closing note together. The note sits between the content
 * and the divider (40px above the pill); a two-line or own-line pill raises
 * the divider, so when that costs the note its room the pill goes COMPACT
 * (two lines inside the one-line height) first. The note is dropped only when
 * even that leaves no room — as it was before #746 on a crowded flyer.
 * Returns { foot, divY, note: { lines, top, lh, size } | null }.
 */
export async function layoutBriefFooter({ cta, contact = '', register = '', note = '', contentBottom, fonts = { serif: SERIF, sans: SANS } }) {
  const NOTE = 33, lhN = Math.round(NOTE * 1.28);
  const nLines = note ? await wrap(note, { size: NOTE, family: fonts.serif, weight: 400 }, W - 2 * 75 - 40) : [];
  const roomTop = contentBottom + 16, noteBlockH = nLines.length * lhN;
  const placeNote = (foot) => {
    const divY = foot.cta.y - 40;
    if (!note || roomTop + noteBlockH + 10 > divY) return { foot, divY, note: null };
    const top = roomTop + Math.max(0, (divY - 10 - noteBlockH - roomTop) / 2);
    return { foot, divY, note: { lines: nLines, top, lh: lhN, size: NOTE } };
  };
  const first = placeNote(await layoutFlyerFooter('brief', { cta, contact, register, fonts }));
  if (!note || first.note) return first;
  const compact = placeNote(await layoutFlyerFooter('brief', { cta, contact, register, fonts, compact: true }));
  return compact.note ? compact : first;
}

// ============================ 1 · NEWS ============================
async function renderNews({ cover, text, brandName, accent, logoBuffer, fontColor, logoPosition, fonts, fontOpt }) {
  const { serif: SERIF, sans: SANS } = fonts;
  const HEAD = 56, TEXT_X = 64, MAXW = 720;
  const chip = (text.category || '').trim();
  // News always carries a chip. When the label is missing (e.g. the flyer was
  // switched TO News from a style with no chip), show a dashed placeholder so the
  // customer knows to add one via "Edit text" — it's clearly not final content.
  const isChipPlaceholder = !chip;
  const chipLabel = chip || 'ADD A LABEL';
  const headline = (text.headline || brandName || '').trim();
  const cta = (text.cta || 'Learn More').trim();
  const opts = { size: HEAD, family: SERIF, weight: 700 };
  // footer — CTA pill (bottom) + logo/brand stamp in a customer-chosen corner
  // (4 corners + hidden). The CTA stays on the bottom row and steps aside if the
  // logo occupies the bottom-left; layoutFlyerFooter keeps it clear of both.
  // Laid out first: a taller or own-line pill lifts the headline above it.
  const M = 56;
  const FOOT_CY = H - M - 32; // bottom-row vertical centre
  const place = stampPlacement(logoPosition);
  const hasLogo = !!logoBuffer && !!place;
  const foot = await layoutFlyerFooter('news', { cta, brandName, logoPosition, hasLogo, fonts });
  const lines = await wrap(headline, opts, MAXW);
  const N = lines.length;
  const LINE_H = Math.round(HEAD * 70 / 62), CAPH = Math.round(HEAD * 46 / 62), LAST = Math.min(904, foot.cta.y - 56);
  const base = lines.map((_, i) => LAST - (N - 1 - i) * LINE_H);
  const L1cap = base[0] - CAPH;
  const zoneTop = Math.max(0, (L1cap - 70) - 10);
  const ink = await inkFor(cover, { x: TEXT_X, y: zoneTop, w: MAXW, h: LAST - zoneTop + 20 }, fontColor);
  const { fill } = ink;
  const chipTxtW = await widthOf(chipLabel, { size: 26, family: SANS, weight: 700 });
  const CHIP_W = chipTxtW + 48, CHIP_H = 46, CHIP_Y = L1cap - 20 - CHIP_H;
  const headT = lines.map((ln, i) => `<text x="${TEXT_X}" y="${base[i]}" font-family="${SERIF}" font-size="${HEAD}" font-weight="700" ${inkHalo(ink)}>${esc(ln)}</text>`).join('');
  // Real chip: solid accent + white text. Placeholder: dashed outline in the zone
  // ink + that ink's text (legible on any photo) — reads as "fill me in".
  const chipSvg = isChipPlaceholder
    ? `<rect x="${TEXT_X}" y="${CHIP_Y}" width="${CHIP_W}" height="${CHIP_H}" rx="8" fill="rgba(0,0,0,0.28)" stroke="${fill}" stroke-width="2" stroke-dasharray="7 5"/><text x="${TEXT_X + 24}" y="${CHIP_Y + 32}" font-family="${SANS}" font-size="26" font-weight="700" ${inkHalo(ink, 2.5)}>${esc(chipLabel)}</text>`
    : `<rect x="${TEXT_X}" y="${CHIP_Y}" width="${CHIP_W}" height="${CHIP_H}" rx="8" fill="${accent}"/><text x="${TEXT_X + 24}" y="${CHIP_Y + 32}" font-family="${SANS}" font-size="26" font-weight="700" fill="${ctaTextOn(accent)}">${esc(chipLabel)}</text>`;
  let stampSvg = '', logoComp = null;
  if (place) {
    if (hasLogo) {
      // Snug white badge that hugs the logo (no wide side-patch, #332). inset
      // x:14/y:6 preserves the previous wide-logo fit box (LGW-28 × LGH-12).
      const badge = await logoBadge({
        logoBuffer, box: foot.logo,
        hAlign: place.h, vAlign: place.v === 'top' ? 'top' : 'center',
        inset: { x: 14, y: 6 }, radius: 10,
      });
      stampSvg = badge.badgeSvg;
      logoComp = badge.comp;
    } else {
      const anchor = place.h === 'left' ? 'start' : 'end';
      const bx = place.h === 'left' ? M : (W - M);
      const by = place.v === 'top' ? (M + 40) : (FOOT_CY + 12);
      stampSvg = `<text x="${bx}" y="${by}" text-anchor="${anchor}" font-family="${SERIF}" font-size="38" font-weight="700" ${inkHalo(ink, 3.5)}>${esc(brandName)}</text>`;
    }
  }
  const overlay = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
    ${chipSvg}${headT}
    ${ctaPillSvg(foot.cta, { fill: accent, ink: ctaTextOn(accent), family: SANS })}
    ${stampSvg}
  </svg>`;
  const comps = [{ input: svgToPng(overlay, fontOpt), left: 0, top: 0 }];
  if (logoComp) comps.push(logoComp);
  return sharp(cover).composite(comps).png({ quality: 90 }).toBuffer();
}

// ============================ 2 · FEATURE ============================
async function renderFeature({ cover, text, brandName, accent, fontColor, logoBuffer = null, logoPosition = null, fonts, fontOpt }) {
  const { serif: SERIF, sans: SANS } = fonts;
  const KICK = 38, HEAD = 81, SUB = 40, PAD = 86;
  const kicker = (brandName || text.category || '').toUpperCase();
  const head = (text.headline || '').toUpperCase();
  const sub = (text.subheading || '').toUpperCase();
  const cta = (text.cta || 'Learn More').trim();
  const lines = await wrap(head, { size: HEAD, family: SERIF, weight: 700 }, W - 2 * PAD);
  // wrap the subheading too (measured WITH its letter-spacing) so a long / list
  // subheading doesn't run off the frame and clip at the edges.
  const subLines = sub ? await wrap(sub, { size: SUB, family: SANS, weight: 600, letterSpacing: 2 }, W - 2 * PAD) : [];
  const N = lines.length, Ns = subLines.length, lhS = Math.round(SUB * 1.2);
  const g1 = 43, g2 = sub ? 54 : 0, lhH = 81;
  const totalH = KICK + g1 + N * lhH + (sub ? g2 + Ns * lhS : 0);
  const top = Math.round((H - totalH) / 2);
  const textZone = { x: PAD, y: top, w: W - 2 * PAD, h: totalH };
  const ink = await inkFor(cover, textZone, fontColor);
  const { fill } = ink;
  const scrim = await textScrim(cover, textZone, fill, 'fsc');
  const kickBase = top + KICK * CAP;
  const headTop = top + KICK + g1;
  const subTop = headTop + N * lhH + g2;
  const headT = lines.map((ln, i) => `<text x="${W / 2}" y="${headTop + i * lhH + HEAD * CAP}" text-anchor="middle" font-family="${SERIF}" font-size="${HEAD}" font-weight="700" letter-spacing="1" ${inkHalo(ink)}>${esc(ln)}</text>`).join('');
  const subT = subLines.map((ln, j) => `<text x="${W / 2}" y="${subTop + j * lhS + SUB * CAP}" text-anchor="middle" font-family="${SANS}" font-size="${SUB}" font-weight="600" letter-spacing="2" ${inkHalo(ink, 3)}>${esc(ln)}</text>`).join('');
  const foot = await layoutFlyerFooter('feature', { cta, logoPosition, hasLogo: !!logoBuffer, fonts });
  // Logo — none by default; an explicit corner in Logo placement composits the logo
  // there. The kicker (brand name) sits at TOP-CENTRE, which no logo corner
  // overlaps, so it ALWAYS shows. ('hidden' hides the LOGO, not the kicker.)
  const placeLogo = LOGO_CORNERS.has(logoPosition) && !!logoBuffer;
  const kickerSvg =
    `<text x="${W / 2}" y="${kickBase}" text-anchor="middle" font-family="${SANS}" font-size="${KICK}" font-weight="700" letter-spacing="6" ${inkHalo(ink, 3)}>${esc(kicker)}</text>`;
  let logoBadgeSvg = '', logoComp = null;
  if (placeLogo) {
    const badge = await logoBadge({
      logoBuffer, box: foot.logo,
      hAlign: logoPosition.endsWith('left') ? 'left' : 'right',
      vAlign: logoPosition.startsWith('top') ? 'top' : 'bottom',
      inset: { x: 13, y: 8 },
    });
    logoBadgeSvg = badge.badgeSvg;
    logoComp = badge.comp;
  }
  const overlay = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
    ${scrim}
    ${kickerSvg}
    ${headT}
    ${subT}
    ${ctaPillSvg(foot.cta, { fill: accent, ink: ctaTextOn(accent), family: SANS })}
    ${logoBadgeSvg}
  </svg>`;
  const comps = [{ input: svgToPng(overlay, fontOpt), left: 0, top: 0 }];
  if (logoComp) comps.push(logoComp);
  return sharp(cover).composite(comps).png({ quality: 90 }).toBuffer();
}

// ============================ 3 · QUOTE ============================
// Forbes-style magazine PULL-QUOTE. By default the quote sits LEFT-aligned LOW
// on the frame, flanked by small accent-coloured quote marks, over a two-line
// attribution (— Name / role). Everything is per-element tunable:
//   quoteAlign      left(default) | center
//   quotePosition   high | center | low(default) — moves ONLY the quote block
//   markColor       flanking marks (default = brand accent)
//   quoteTextColor  the quote lines           (default = zone-aware auto ink)
//   attributionColor the name + role lines    (default = zone-aware auto ink)
//   companyNameColor the brand-name text      (default = zone-aware auto ink)
// The CTA pill and the company-name/logo stay anchored at the bottom (they do
// NOT move with quotePosition). Logo behaves EXACTLY like News: an explicit
// corner (incl. legacy left/right) + a logo image → a white logo badge at that
// corner; default → the company NAME as text; 'hidden' → neither. The AI hero is
// never touched — legibility comes from the auto ink + glyph halo only.
async function renderQuote({
  cover, text, brandName, accent, fontColor, logoPosition, logoBuffer = null,
  quoteAlign = 'left', quotePosition = 'low',
  markColor = '', quoteTextColor = '', attributionColor = '', companyNameColor = '',
  fonts, fontOpt,
}) {
  const { serif: SERIF, sans: SANS } = fonts;
  void fontColor; // Quote uses per-element colours below, not the shared fontColor.
  const HEAD = 56, PAD = 90, MAXW = W - 2 * PAD;
  const quote = (text.headline || '').trim();
  const name = (text.subheading || '').trim();
  const role = (text.attributionRole || '').trim();
  const cta = (text.cta || 'Learn More').trim();

  // Normalise the two enums here so an empty '' (the "use default" sentinel the
  // routes persist) resolves to the LEFT / LOW defaults.
  const align = quoteAlign === 'center' ? 'center' : 'left';
  const pos = (quotePosition === 'high' || quotePosition === 'center') ? quotePosition : 'low';
  const alignLeft = align === 'left';
  const textX = alignLeft ? PAD : W / 2;
  const anchor = alignLeft ? 'start' : 'middle';

  const qOpts = { size: HEAD, family: SERIF, weight: 700 };
  const lines = await wrap(quote, qOpts, MAXW);
  const N = lines.length, lhH = 63;

  // Modest inline flanking marks (~0.58× the quote size), NOT the old oversized
  // floating glyph. nameSize/roleSize drive the two attribution lines.
  const MARK = Math.round(HEAD * 0.58);
  const nameSize = 30, roleSize = 24;
  const markToQuote = 18, gapQuoteToAttr = 50, nameToRole = 32;

  // Relative offsets (from the block top) → block height, so we can slot the
  // whole block into a safe vertical band by quotePosition.
  const relQ0 = MARK + markToQuote + HEAD * CAP;   // first quote-line baseline
  const relLastQ = relQ0 + (N - 1) * lhH;          // last quote-line baseline
  const relName = relLastQ + gapQuoteToAttr;       // name baseline
  const relRole = relName + nameToRole;            // role baseline (if any)
  const blockH = (role ? relRole : relName) + 14;

  // Bottom furniture — anchored, does NOT move with the quote block.
  const M = 56, CTA_H = 64, CTA_Y = H - M - CTA_H;  // 960
  const place = stampPlacement(logoPosition);       // null when 'hidden'
  const foot = await layoutFlyerFooter('quote', { cta, brandName, logoPosition, hasLogo: !!logoBuffer, fonts });
  // The band the quote block may occupy — always clears the CTA row + top edge
  // (a two-line pill is taller, so the band ends above ITS top).
  const SAFE_TOP = 112, SAFE_BOTTOM = foot.cta.y - 40;   // 112 .. 920 for a one-line pill
  let blockTop;
  if (pos === 'high') blockTop = SAFE_TOP;
  else if (pos === 'center') blockTop = SAFE_TOP + Math.max(0, ((SAFE_BOTTOM - SAFE_TOP) - blockH) / 2);
  else blockTop = SAFE_BOTTOM - blockH;             // 'low' (default)
  // Clamp so the block never overlaps the CTA or runs off-canvas.
  blockTop = Math.max(SAFE_TOP, Math.min(blockTop, SAFE_BOTTOM - blockH));
  if (blockTop < SAFE_TOP) blockTop = SAFE_TOP;

  const openMarkBase = blockTop + MARK;
  const q0 = blockTop + relQ0;
  const lastQ = blockTop + relLastQ;
  const nameBase = blockTop + relName;
  const roleBase = blockTop + relRole;

  // Per-element inks — each resolves independently (empty override → zone-aware
  // auto ink). Marks default to the brand ACCENT to match the reference red.
  const quoteInk = await inkFor(cover, { x: PAD, y: blockTop, w: MAXW, h: blockH }, quoteTextColor);
  // The attribution's zone is what it draws: from the name's cap line (plus the
  // halo) to the last line's descenders — the role line too, when there is one.
  const attrTop = nameBase - Math.round(nameSize * CAP) - 8;
  const attrBottom = (role ? roleBase + Math.round(roleSize * 0.25) : nameBase + Math.round(nameSize * 0.25)) + 8;
  const attrInk = await inkFor(cover, { x: PAD, y: attrTop, w: MAXW, h: attrBottom - attrTop }, attributionColor);
  const markBase = HEX6(markColor) ? normHex(markColor) : accent;
  const markInk = { fill: markBase, halo: relLum(markBase) > 0.5 ? 'rgba(0,0,0,0.55)' : 'rgba(255,255,255,0.62)' };

  const headT = lines.map((ln, i) =>
    `<text x="${textX}" y="${q0 + i * lhH}" text-anchor="${anchor}" font-family="${SERIF}" font-size="${HEAD}" font-weight="700" ${inkHalo(quoteInk)}>${esc(ln)}</text>`).join('');

  // Flanking marks: opening mark at the block start (just above line 1); closing
  // mark trailing the last line's final word (measured so it hugs the text).
  const lastW = await widthOf(lines[N - 1] || '', qOpts);
  const closeX = alignLeft ? (textX + lastW + 12) : (W / 2 + lastW / 2 + 12);
  const marksT =
    `<text x="${textX}" y="${openMarkBase}" text-anchor="${anchor}" font-family="${SERIF}" font-size="${MARK}" font-weight="700" ${HALO(markInk.fill, markInk.halo, 3)}>&#8220;</text>`
    + `<text x="${closeX}" y="${lastQ}" text-anchor="start" font-family="${SERIF}" font-size="${MARK}" font-weight="700" ${HALO(markInk.fill, markInk.halo, 3)}>&#8221;</text>`;

  // Attribution — line 1 "— Name" (bold), optional line 2 role (lighter/smaller).
  // No name → nothing; name-but-no-role → single line (no empty gap).
  let attrT = '';
  if (name) {
    attrT += `<text x="${textX}" y="${nameBase}" text-anchor="${anchor}" font-family="${SANS}" font-size="${nameSize}" font-weight="700" ${inkHalo(attrInk, 3)}>${esc(`— ${name}`)}</text>`;
    if (role) attrT += `<text x="${textX}" y="${roleBase}" text-anchor="${anchor}" font-family="${SANS}" font-size="${roleSize}" font-weight="400" ${inkHalo(attrInk, 2.5)}>${esc(role)}</text>`;
  }

  // CTA pill (anchored bottom) — steps aside when the logo/name sits bottom-left
  // (foot.cta, laid out above).

  // Logo / company-name — News idiom. An explicit corner (incl. legacy
  // left/right) + a logo image → white badge at that corner; default → company
  // NAME text; 'hidden' → neither (place is null).
  const wantsLogo = !!logoBuffer && !!place
    && (LOGO_CORNERS.has(logoPosition) || logoPosition === 'left' || logoPosition === 'right');
  let stampSvg = '', logoComp = null;
  if (place) {
    if (wantsLogo) {
      const badge = await logoBadge({
        logoBuffer, box: foot.logo,
        hAlign: place.h, vAlign: place.v === 'top' ? 'top' : 'center',
        inset: { x: 13, y: 8 },
      });
      stampSvg = badge.badgeSvg;
      logoComp = badge.comp;
    } else {
      const bx = place.h === 'left' ? M : (W - M);
      const by = place.v === 'top' ? (M + 40) : (CTA_Y + CTA_H / 2 + 12);
      const nameAnchor = place.h === 'left' ? 'start' : 'end';
      const nameZoneX = place.h === 'left' ? M : Math.round(W * 0.5);
      const nameInk = await inkFor(cover, { x: nameZoneX, y: by - 34, w: Math.round(W * 0.5 - M), h: 60 }, companyNameColor);
      stampSvg = `<text x="${bx}" y="${by}" text-anchor="${nameAnchor}" font-family="${SERIF}" font-size="38" font-weight="700" letter-spacing="1.5" ${inkHalo(nameInk, 3.5)}>${esc((brandName || '').toUpperCase())}</text>`;
    }
  }

  const overlay = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
    ${marksT}
    ${headT}
    ${attrT}
    ${ctaPillSvg(foot.cta, { fill: accent, ink: ctaTextOn(accent), family: SANS })}
    ${stampSvg}
  </svg>`;
  const comps = [{ input: svgToPng(overlay, fontOpt), left: 0, top: 0 }];
  if (logoComp) comps.push(logoComp);
  return sharp(cover).composite(comps).png({ quality: 90 }).toBuffer();
}

// ============================ 4 · EVENT ============================
const STAMP_GAP = 24, STAMP_TILT = -7;
// A stamp that cannot sit beside the pill is stuck ON its top-left corner,
// overlapping the pill by this much (#746 UX: floating above the row it read
// as stranded). The pill's text starts ~20px below its top, so it stays clear.
const STAMP_ATTACH = 12, STAMP_ATTACH_INSET = 16;
/**
 * Where the Event price stamp goes (#745). It used to be pinned at x=540, so a
 * long CTA or price ran under it. Beside the pill — never left of centre — when
 * the tilted box fits between the pill and the brand with STAMP_GAP each side;
 * otherwise attached to the pill's top-left corner (`ownLine`). Pure, so the
 * placement contract is testable without rendering. Returns centre + extents.
 */
export function placePriceStamp({ ctaLeft, ctaRight, rightEdge, ctaTop, rowCY, bw, bh }) {
  // Extent of the TILTED box — its corners reach past the unrotated rect.
  const rad = Math.abs(STAMP_TILT) * Math.PI / 180;
  const halfX = (bw * Math.cos(rad) + bh * Math.sin(rad)) / 2;
  const halfY = (bh * Math.cos(rad) + bw * Math.sin(rad)) / 2;
  const besideCx = Math.max(W / 2, ctaRight + STAMP_GAP + halfX);
  if (besideCx + halfX <= rightEdge - STAMP_GAP) {
    return { bw, bh, cx: besideCx, cy: rowCY, halfX, halfY, ownLine: false };
  }
  return { bw, bh, cx: ctaLeft + STAMP_ATTACH_INSET + halfX, cy: ctaTop + STAMP_ATTACH - halfY, halfX, halfY, ownLine: true };
}
async function renderEvent({ cover, text, brandName, accent, fontColor, subjectBox = null, logoBuffer = null, logoPosition = null, fonts, fontOpt }) {
  const { serif: SERIF, sans: SANS } = fonts;
  const cardX = 54, cardW = 972, padS = 52, padT = 48, padB = 46;
  const innerX = cardX + padS, innerW = cardW - 2 * padS;
  const TITLE = 56, FACTS = 35, lhT = 63, lhF = 46, M = 56;
  const title = (text.headline || '').trim();
  // Structured facts line (date · place · time) from the Brief-style fields; price
  // is shown as a stamp instead. Fall back to the legacy single facts line.
  const dateS = (text.date || '').trim(), timeS = (text.time || '').trim();
  const locS = (text.location || '').trim(), priceS = formatFlyerPrice(text.price);
  const structured = [dateS, locS, timeS].filter(Boolean).join(', ');
  const facts = structured || (text.subheading || text.body || '').trim();
  const cta = (text.cta || 'Learn More').trim();
  const tLines = await wrap(title, { size: TITLE, family: SERIF, weight: 700 }, innerW);
  const fLines = facts ? await wrap(facts, { size: FACTS, family: SANS, weight: 600 }, innerW) : [];

  // Card now holds ONLY the title + facts (CTA / price / brand float on the photo
  // below), so it's small and can float top or bottom without dragging those with
  // it. Bottom row (CTA · price · brand) is fixed on the photo near the bottom.
  const cardH = padT + tLines.length * lhT + (fLines.length ? 20 + fLines.length * lhF : 0) + padB;
  const rowCY = H - M - 34;                      // bottom-row vertical centre (~990)

  // Where a logo will sit (if any). Logo badge = LGW×LGH in a corner (see below).
  const LGH = 64, LGM = 56;
  const placeLogo = LOGO_CORNERS.has(logoPosition) && !!logoBuffer;
  const logoTop = placeLogo && logoPosition.startsWith('top');

  // Placement: auto — the vision subject box when present, else top/bottom
  // busyness. At bottom the card sits ABOVE the photo CTA row.
  let atTop;
  {
    const cy = (subjectBox && typeof subjectBox.y === 'number') ? subjectBox.y + subjectBox.h / 2 : null;
    if (cy != null) {
      atTop = cy > H * 0.52;
    } else {
      const topBusy = await zoneDetail(cover, { x: 0, y: 0, w: W, h: Math.round(H * 0.40) });
      const botBusy = await zoneDetail(cover, { x: 0, y: Math.round(H * 0.55), w: W, h: Math.round(H * 0.30) });
      atTop = topBusy <= botBusy;
    }
  }
  // Card stays where chosen; it just starts BELOW a top-corner logo so they don't
  // overlap (a bottom-corner logo lives in the CTA row, already below the card).
  const topStart = logoTop ? (LGM + LGH + 14) : 54;

  // ── Bottom-row geometry: [logo] · CTA pill · price stamp · brand (right) ──
  // Every block is laid out from measured widths (layoutFlyerFooter): the pill
  // starts after a bottom-left logo and stops short of the brand, and the stamp
  // sits beside the pill when it fits, else on its own line above it.
  const foot = await layoutFlyerFooter('event', { cta, brandName, logoPosition, hasLogo: !!logoBuffer, price: priceS, fonts });
  const { stamp, nameOverlapsLogo } = foot;
  // A bottom card sits above the footer's highest point (a lifted stamp, an
  // own-line pill, a two-line brand name) so they never meet.
  const cardTop = atTop ? topStart : (foot.top - 28 - cardH);
  const cardColor = await themedDark(cover);
  const titleTop = cardTop + padT;
  const factsTop = titleTop + tLines.length * lhT + 20;
  const titleFill = HEX6(fontColor) ? normHex(fontColor) : '#fff';
  const factTint = 'rgba(255,255,255,0.82)';
  const titleHalo = 'rgba(0,0,0,0.5)';
  const titleTh = tLines.map((ln, i) => `<text x="${innerX}" y="${titleTop + i * lhT + TITLE * CAP}" font-family="${SERIF}" font-size="${TITLE}" font-weight="700" ${HALO(titleFill, titleHalo, 3)}>${esc(ln)}</text>`).join('');
  const factsTh = fLines.map((ln, j) => `<text x="${innerX}" y="${factsTop + j * lhF + FACTS * 0.8}" font-family="${SANS}" font-size="${FACTS}" font-weight="600" ${HALO(factTint, titleHalo, 2.5)}>${esc(ln)}</text>`).join('');

  const ctaSvg = ctaPillSvg(foot.cta, { fill: accent, ink: ctaTextOn(accent), family: SANS });
  // Brand NAME (bottom-right) ALWAYS shows — there is no "hide brand name". It only
  // steps aside when a logo lands on its exact spot (bottom-right). ('hidden' in
  // Logo placement hides the LOGO, not the name — placeLogo is already false then.)
  // Brand name uses the same zone-aware TEXT ink as the rest of the flyer (white on
  // a dark bottom, dark on a bright one) — NOT the brand colour, which was
  // low-contrast over photos. Sampled from the bottom-right where it sits.
  // A long name is bounded by layoutFlyerFooter (smaller, then two lines).
  const nb = foot.brand;
  const nameInk = await pickInk(cover, nb
    ? { x: Math.min(nb.x, Math.round(W * 0.5)), y: Math.min(nb.y - 4, rowCY - 34), w: W - M - Math.min(nb.x, Math.round(W * 0.5)), h: Math.max(68, nb.h + 8) }
    : { x: Math.round(W * 0.5), y: rowCY - 34, w: Math.round(W * 0.5 - M), h: 68 });
  const brandSvg = (nameOverlapsLogo || !nb) ? '' : nb.lines.map((ln, i) =>
    `<text x="${W - M}" y="${nb.baselines[i]}" text-anchor="end" font-family="${SERIF}" font-size="${nb.size}" font-weight="700" letter-spacing="1.5" ${inkHalo(nameInk, 3.5)}>${esc(ln)}</text>`).join('');
  // Optional logo badge (white pill + logo image, composited below) at the corner.
  let logoBadgeSvg = '', logoComp = null;
  if (placeLogo) {
    const badge = await logoBadge({
      logoBuffer, box: foot.logo,
      hAlign: logoPosition.endsWith('left') ? 'left' : 'right',
      vAlign: logoPosition.startsWith('top') ? 'top' : 'center',
      inset: { x: 13, y: 8 },
    });
    logoBadgeSvg = badge.badgeSvg;
    logoComp = badge.comp;
  }
  // Price stamp at the spot chosen above. Only when a price is set.
  let priceStamp = '';
  if (stamp) {
    const { sfs, bw, bh, cx: cxr, cy: cyr } = stamp;
    const bx = cxr - bw / 2, by = cyr - bh / 2;
    priceStamp = `<g transform="rotate(${STAMP_TILT} ${cxr} ${cyr})">`
      + `<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="13" fill="${accent}" stroke="#ffffff" stroke-width="2.5"/>`
      + `<text x="${cxr}" y="${cyr + 11}" text-anchor="middle" font-family="${SANS}" font-size="${sfs}" font-weight="700" fill="${ctaTextOn(accent)}">${esc(priceS)}</text></g>`;
  }

  const overlay = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
    <rect x="${cardX}" y="${cardTop}" width="${cardW}" height="${cardH}" rx="40" fill="${cardColor}" fill-opacity="0.7"/>
    ${titleTh}${factsTh}
    ${ctaSvg}
    ${brandSvg}
    ${logoBadgeSvg}
    ${priceStamp}
  </svg>`;
  const comps = [{ input: svgToPng(overlay, fontOpt), left: 0, top: 0 }];
  if (logoComp) comps.push(logoComp);
  return sharp(cover).composite(comps).png({ quality: 90 }).toBuffer();
}

// ============================ 5 · BRIEF ============================
async function renderBrief({ hero, text, brandName, accent, contact, fontColor, bg, fonts, fontOpt }) {
  const { serif: SERIF, sans: SANS } = fonts;
  const BG = HEX6(bg) ? normHex(bg) : '#eef1f4';
  // Background-aware inks: everything painted directly on BG derives from a base
  // ink that flips light/dark by BG luminance (a customer fontColor wins), then
  // muted labels/sub/divider pull toward BG so they keep contrast on ANY bg —
  // gold, dark, or a saturated brand colour. The white details card is a fixed
  // surface, so its text stays dark regardless (CARD_*).
  const bgDark = relLum(BG) < 0.5;
  const INK = HEX6(fontColor) ? normHex(fontColor) : (bgDark ? '#f4f6f9' : NAVY);
  const SUBc = mixHex(INK, BG, 0.26);   // tagline — softly muted, still legible
  const LABEL = mixHex(INK, BG, 0.42);  // eyebrow labels on BG (WHAT'S INCLUDED / REGISTER)
  const LINE_BG = mixHex(INK, BG, 0.76); // faint footer divider in the ink's direction
  // Brand name ALWAYS keeps the brand accent (identity) — only a near-invisible
  // accent-on-similar-bg combo gets nudged to a readable shade of the same hue.
  const BRAND = ensureOnBg(accent, BG, 1.5);
  const ctaText = relLum(accent) > 0.62 ? NAVY : '#ffffff';
  const CARD = '#ffffff', CARD_LINE = '#dde2e8', CARD_LABEL = '#9aa1ad', CARD_INK = NAVY;
  const M = 75, LX = M, LW = 560;
  const IMG_W = 380, IMG_H = 300, IMG_X = W - M - IMG_W, IMG_Y = 88;

  // #269 richer Brief content model. Empty details rows / note / highlights just
  // drop out of the layout (never a half-filled block).
  const headline = (text.headline || '').trim();
  const tagline = (text.subheading || '').trim();
  const highlights = String(text.body || '').split(/\s*[\n|]\s*/).map((s) => s.trim()).filter(Boolean).slice(0, 6);
  const details = [['Date', text.date], ['Time', text.time], ['Price', formatFlyerPrice(text.price)], ['Where', text.location]]
    .map(([k, v]) => [k, String(v || '').trim()]).filter(([, v]) => v);
  const note = (text.note || '').trim();
  const cta = (text.cta || 'Learn More').trim();
  const registerLine = String(text.register || '').trim();
  const contactLine = contact ? String(contact).trim() : '';

  // ── left column: brand → headline → tagline → highlights ──
  let left = `<text x="${LX}" y="128" font-family="${SERIF}" font-size="38" font-weight="700" letter-spacing="1.5" fill="${BRAND}">${esc((brandName || '').toUpperCase())}</text>`;
  const HEAD = 74, lhH = Math.round(HEAD * 0.98), headBase0 = 168 + Math.round(HEAD * 0.74);
  const hLines = await wrap(headline, { size: HEAD, family: SERIF, weight: 700 }, LW);
  hLines.forEach((ln, i) => { left += `<text x="${LX}" y="${headBase0 + i * lhH}" font-family="${SERIF}" font-size="${HEAD}" font-weight="700" fill="${INK}">${esc(ln)}</text>`; });
  const TAG = 30, lhT = Math.round(TAG * 1.32), tagTop = headBase0 + (hLines.length - 1) * lhH + 44;
  const tagLines = tagline ? await wrap(tagline, { size: TAG, family: SANS, weight: 500 }, LW) : [];
  tagLines.forEach((ln, i) => { left += `<text x="${LX}" y="${tagTop + i * lhT}" font-family="${SANS}" font-size="${TAG}" font-weight="500" fill="${SUBc}">${esc(ln)}</text>`; });

  let by = tagTop + (Math.max(1, tagLines.length) - 1) * lhT + 50;
  if (highlights.length) {
    // Shrink-to-fit so up to 6 highlights stay above the note/footer band. Scale
    // the bullet font + line-height together (down to 74%) until the whole block
    // fits under budgetBottom. Cheap now that widthOf uses getBBox (no raster).
    const BUL0 = 30, LH0 = 44, GAP0 = 16, labelH = 40, budgetBottom = 824;
    let scale = 1, wrapped = null;
    for (let attempt = 0; attempt < 4; attempt++) {
      const BUL = Math.round(BUL0 * scale);
      wrapped = [];
      let probe = by + labelH;
      for (const h of highlights) {
        const hl = await wrap(h, { size: BUL, family: SANS, weight: 500 }, LW - 44);
        wrapped.push(hl);
        probe += hl.length * Math.round(LH0 * scale) + Math.round(GAP0 * scale);
      }
      if (probe <= budgetBottom || scale <= 0.74) break;
      scale = Math.max(0.74, scale - 0.1);
    }
    const BUL = Math.round(BUL0 * scale), lhBul = Math.round(LH0 * scale), gap = Math.round(GAP0 * scale);
    const dotR = Math.max(5, Math.round(7 * scale));
    left += `<text x="${LX}" y="${by}" font-family="${SANS}" font-size="20" font-weight="700" letter-spacing="3" fill="${LABEL}">WHAT'S INCLUDED</text>`;
    by += labelH;
    highlights.forEach((h, hi) => {
      const hl = wrapped[hi];
      left += `<circle cx="${LX + 8}" cy="${by - Math.round(10 * scale)}" r="${dotR}" fill="${BRAND}"/>`;
      hl.forEach((ln, i) => { left += `<text x="${LX + 40}" y="${by + i * lhBul}" font-family="${SANS}" font-size="${BUL}" font-weight="500" fill="${INK}">${esc(ln)}</text>`; });
      by += hl.length * lhBul + gap;
    });
  }
  const leftBottom = by;

  // ── right column: small photo + details card ──
  const imgB = await sharp(hero).resize(IMG_W, IMG_H, { fit: 'cover' }).toBuffer();
  const mask = Buffer.from(`<svg width="${IMG_W}" height="${IMG_H}"><rect width="${IMG_W}" height="${IMG_H}" rx="20" fill="#fff"/></svg>`);
  const rounded = await sharp(imgB).composite([{ input: mask, blend: 'dest-in' }]).png().toBuffer();

  let card = '', cardBottom = IMG_Y + IMG_H;
  if (details.length) {
    const CX = IMG_X, CW = IMG_W, CY = IMG_Y + IMG_H + 28, ROW_H = 78, PAD = 26;
    const CH = PAD * 2 + details.length * ROW_H;
    cardBottom = CY + CH;
    card = `<rect x="${CX}" y="${CY}" width="${CW}" height="${CH}" rx="20" fill="${CARD}" stroke="${CARD_LINE}" stroke-width="1.5"/>`;
    details.forEach(([label, value], i) => {
      const ry = CY + PAD + i * ROW_H;
      if (i > 0) card += `<line x1="${CX + PAD}" y1="${ry - 8}" x2="${CX + CW - PAD}" y2="${ry - 8}" stroke="${CARD_LINE}" stroke-width="1"/>`;
      card += `<text x="${CX + PAD}" y="${ry + 24}" font-family="${SANS}" font-size="18" font-weight="700" letter-spacing="2" fill="${CARD_LABEL}">${esc(label.toUpperCase())}</text>`;
      card += `<text x="${CX + PAD}" y="${ry + 56}" font-family="${SANS}" font-size="27" font-weight="600" fill="${CARD_INK}">${esc(value)}</text>`;
    });
  }

  // ── footer: CTA pill + register/contact, and the closing note ──
  // The pill stops short of the contact/register block; a two-line or own-line
  // pill raises the divider, and layoutBriefFooter keeps the note's room
  // (compact pill first) before it would ever drop the note.
  const CTA_H = 62, CTA_Y = H - M - CTA_H;
  const { foot, divY: DIV_Y, note: noteLayout } = await layoutBriefFooter({
    cta, contact: contactLine, register: registerLine, note, contentBottom: Math.max(leftBottom - 22, cardBottom), fonts,
  });
  let footer =
    `<line x1="${M}" y1="${DIV_Y}" x2="${W - M}" y2="${DIV_Y}" stroke="${LINE_BG}" stroke-width="2"/>` +
    ctaPillSvg(foot.cta, { fill: accent, ink: ctaText, family: SANS });
  // Right-side footer: contact (who to reach) and register (where to sign up) are
  // distinct — show BOTH when present, stacked, so filling a register link never
  // drops the name/number. With only one, it sits as a single labelled block.
  const RX = W - M;
  const rightBlock = (label, value, labY, valY, valSize) =>
    `<text x="${RX}" y="${labY}" text-anchor="end" font-family="${SANS}" font-size="15" font-weight="700" letter-spacing="1.5" fill="${LABEL}">${label}</text>`
    + `<text x="${RX}" y="${valY}" text-anchor="end" font-family="${SANS}" font-size="${valSize}" font-weight="600" fill="${INK}">${esc(value)}</text>`;
  if (registerLine && contactLine) {
    // two compact stacked blocks within the CTA-row band
    footer += rightBlock('CONTACT', contactLine, CTA_Y + 2, CTA_Y + 22, 19);
    footer += rightBlock('REGISTER', registerLine, CTA_Y + 44, CTA_Y + 64, 21);
  } else if (registerLine || contactLine) {
    const isReg = !!registerLine;
    footer += rightBlock(isReg ? 'REGISTER' : 'CONTACT', isReg ? registerLine : contactLine, CTA_Y + CTA_H / 2 - 4, CTA_Y + CTA_H / 2 + 22, 23);
  }

  // ── closing note: centred italic serif in the band above the divider ──
  const noteSvg = noteLayout ? noteLayout.lines.map((ln, i) =>
    `<text x="${W / 2}" y="${noteLayout.top + i * noteLayout.lh + Math.round(noteLayout.size * 0.74)}" text-anchor="middle" font-family="${SERIF}" font-size="${noteLayout.size}" font-style="italic" fill="${INK}">${esc(ln)}</text>`).join('') : '';

  const overlay = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">${left}${card}${noteSvg}${footer}</svg>`;
  const base = sharp({ create: { width: W, height: H, channels: 4, background: { ...hexRgb(BG), alpha: 1 } } });
  return base.composite([
    { input: rounded, left: IMG_X, top: IMG_Y },
    { input: svgToPng(overlay, fontOpt), left: 0, top: 0 },
  ]).png({ quality: 90 }).toBuffer();
}

/**
 * Render a flyer template to a final 1080×1080 PNG buffer.
 * @param {object} p
 * @param {string} p.style      internal enum key (editorial/feature/headline/event/fullbleed)
 * @param {object} p.text       flyerText { category, headline, subheading, body, cta }
 * @param {object} p.brand      brand doc (name, branding.colors.accent, contact, website)
 * @param {Buffer} p.heroBuffer raw (un-resized) hero image buffer
 * @param {Buffer} [p.logoBuffer] optional logo image (News / Feature / Event)
 * @param {object} [p.subjectBox] optional {x,y,w,h} subject bbox (Event reframe)
 * @param {string} [p.fontColor] optional hex override for the headline text color
 * @param {string} [p.logoPosition] 'default' | top-left | top-right | bottom-left | bottom-right | 'hidden' — logo/brand-stamp placement
 */
export async function renderFlyerTemplate(opts = {}) {
  if (!DEBUG) return _renderFlyerTemplate(opts);
  __measures = 0; __measureMs = 0;
  const t0 = Date.now();
  const buf = await _renderFlyerTemplate(opts);
  const plan = reframePlan(opts.style, opts.subjectBox);
  dbg(`style=${opts.style} template=${STYLE_TO_TEMPLATE[opts.style] || 'news'}`
    + ` reframe=${plan ? `${plan.zoom}x@${plan.vpos}` : 'none'}`
    + ` fontColor=${opts.fontColor || 'auto'} logoPos=${opts.logoPosition || 'default'}`
    + ` sysScan=${RESVG_FONT.loadSystemFonts}`
    + ` -> ${Date.now() - t0}ms (measures=${__measures}, ${__measureMs}ms)`);
  return buf;
}
// ── affiliation line (bottom attribution, common to all 5 templates) ────────
// Every template's bottom furniture ends at y ≈ 1024, so the affiliation owns
// 1024..1080, and extra lines stack UPWARD from AFFIL_LAST_BASELINE.
const AFFIL_SIDE = 48;                       // side gutter each end (W - 96 usable)
const AFFIL_LAST_BASELINE = H - 24;          // unchanged from the pre-#553 single line
// A 3rd line does not fit above y=1024 from the 2-line baseline, so the manual-
// break block spends the unused strip BELOW it instead. Moving this up again
// pushes the top line back over the footer.
const AFFIL_LAST_BASELINE_3 = H - 10;
const AFFIL_3LINE_MAX_SIZE = 12;             // above this a 3rd line crosses y ≈ 1024
const AFFIL_SIZE_1LINE = [16, 15];           // sizes we'll keep on ONE line
const AFFIL_SIZE_WRAP = [14, 13, 12, 11];    // wrapped sizes (>14px would hit y=1024)
const AFFIL_OPTS = (size, family = SANS) => ({ size, family, weight: 600, letterSpacing: 0.3 });

/** Trim ONE line until it fits, ending in an ellipsis. `wrap` breaks only on
 *  whitespace, so a single token longer than the strip (a 200-char URL) comes
 *  back over-wide — the #553 silent clip again unless truncated here. */
async function fitAffiliationLine(text, size, maxW, forceEllipsis = false, sans = SANS) {
  const plain = text.replace(/…+$/, '');
  const w = await widthOf(forceEllipsis ? `${plain}…` : plain, AFFIL_OPTS(size, sans));
  if (w <= maxW) return { line: forceEllipsis ? `${plain}…` : plain, truncated: forceEllipsis };
  let s = plain.slice(0, Math.max(1, Math.floor((plain.length * maxW) / w) - 1));
  for (let i = 0; i < 24; i++) {
    if ((await widthOf(`${s.trimEnd()}…`, AFFIL_OPTS(size, sans))) <= maxW) break;
    const space = s.lastIndexOf(' ');
    s = s.slice(0, Math.max(1, space > 0 ? space : s.length - Math.max(1, Math.ceil(s.length * 0.08))));
  }
  return { line: `${s.trimEnd()}…`, truncated: true };
}

/** Wrap each author-typed segment separately and concatenate — the break the
 *  author typed survives, everything else still goes through the SHARED `wrap`.
 *  One segment in = exactly `wrap(text)` out. */
async function wrapAffiliationSegments(segments, opts, maxW) {
  const out = [];
  for (const seg of segments) out.push(...await wrap(seg, opts, maxW));
  return out;
}

/** The 3rd line is only reachable at a size that still clears the footer. */
const affiliationLineBudget = (size, budget) =>
  (budget > AFFILIATION_MAX_LINES && size > AFFIL_3LINE_MAX_SIZE) ? AFFILIATION_MAX_LINES : budget;

/** Font size + line breaks for the affiliation, via the SHARED `wrap` helper
 *  (never a second engine). Limits live in src/flyers/affiliation.js. */
async function layoutAffiliation(t, sans = SANS) {
  const maxW = W - 2 * AFFIL_SIDE;
  const segments = affiliationSegments(t);
  const manual = segments.length > 1;
  const single = segments[0] || '';
  // An author-typed break is an instruction about WHERE the line breaks, so it
  // is never collapsed back onto one line — and only it unlocks a 3rd line.
  const budget = manual ? AFFILIATION_MAX_LINES_MANUAL : AFFILIATION_MAX_LINES;
  const w16 = await widthOf(manual ? segments.join(' ') : single, AFFIL_OPTS(16, sans));
  if (!manual) {
    for (const size of AFFIL_SIZE_1LINE) {
      // Advance widths scale with font-size, so w16 rules out a size for ~free.
      if ((w16 * size) / 16 > maxW) continue;
      if (size === 16 || (await widthOf(single, AFFIL_OPTS(size, sans))) <= maxW) return { size, lines: [single] };
    }
  }
  // `ceiling` is perfect packing — the largest size that COULD hold the text in
  // `budget` lines. Real wrapping is never better (segment breaks only make it
  // worse), so starting there skips no size that would work, and saves wraps
  // costing a measure PER WORD.
  const ceiling = (16 * maxW * budget) / w16;
  let size = AFFIL_SIZE_WRAP[AFFIL_SIZE_WRAP.length - 1];
  let lines = null;
  for (const s of AFFIL_SIZE_WRAP) {
    if (s > ceiling) continue;
    size = s;
    lines = await wrapAffiliationSegments(segments, AFFIL_OPTS(s, sans), maxW);
    if (lines.length <= affiliationLineBudget(s, budget)) break;
    lines = null;
  }
  if (!lines) lines = await wrapAffiliationSegments(segments, AFFIL_OPTS(size, sans), maxW);
  // Past the 11px floor and still over budget — only a legacy value predating
  // the cap. Drop the overflow with a VISIBLE ellipsis.
  const cap = affiliationLineBudget(size, budget);
  const dropped = lines.length > cap;
  const kept = lines.slice(0, cap);
  let truncated = false;
  const out = [];
  for (let i = 0; i < kept.length; i++) {
    const r = await fitAffiliationLine(kept[i], size, maxW, dropped && i === kept.length - 1, sans);
    if (r.truncated) truncated = true;
    out.push(r.line);
  }
  return truncated ? { size, lines: out, truncated } : { size, lines: out };
}

// Affiliation line — a tiny centred attribution at the very bottom (e.g. "An
// initiative of <parent org>"), COMMON to all 5 templates so it's applied once as
// a post-composite step. Empty (most brands) → no-op. Ink adapts to the bottom
// strip's brightness (light text on a dark footer/photo, dark on a light one);
// the font shrinks and the line WRAPS (max AFFILIATION_MAX_LINES, or 3 when the
// author typed the break) to fit.
async function stampAffiliation(baseBuf, text, sans = SANS, fontOpt = RESVG_FONT) {
  const t = String(text || '').trim();
  if (!t) return baseBuf;
  const { size, lines, truncated } = await layoutAffiliation(t, sans);
  if (truncated) {
    console.warn(`[flyerRender] affiliation truncated to ${lines.length} lines at ${size}px`
      + ` — ${t.length} chars exceeds what the foot strip holds (cap is ${AFFILIATION_MAX_CHARS})`);
  }
  const lineH = Math.round(size * 1.22);
  const lastBaseline = lines.length > AFFILIATION_MAX_LINES ? AFFIL_LAST_BASELINE_3 : AFFIL_LAST_BASELINE;
  const baselines = lines.map((_, i) => lastBaseline - (lines.length - 1 - i) * lineH);
  // Only a genuinely LIGHT bottom (e.g. Brief's off-white bg, or a bright-sky
  // photo) uses dark text; everything else — including mid-tone photos like grass
  // (~0.55) that read poorly either way — uses WHITE text with a strong dark halo,
  // which stays legible on almost any background. Full-opacity fill + a fat halo
  // + bold weight so the tiny line holds up over busy imagery.
  // The zone extends UP over every line; one line resolves to the pre-#553 zone.
  const zoneTop = Math.min(H - 54, baselines[0] - Math.round(size * CAP) - 6);
  const lum = await zoneLuminance(baseBuf, { x: 0, y: zoneTop, w: W, h: (H - 2) - zoneTop });
  const darkBg = lum < 0.68;
  const fill = darkBg ? '#ffffff' : '#161412';
  const halo = darkBg ? 'rgba(0,0,0,0.78)' : 'rgba(255,255,255,0.82)';
  const texts = lines.map((ln, i) =>
    `<text x="${W / 2}" y="${baselines[i]}" text-anchor="middle" font-family="${sans}" font-size="${size}" font-weight="600" letter-spacing="0.3" ${HALO(fill, halo, 4.5)}>${esc(ln)}</text>`).join('');
  const svg = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">${texts}</svg>`;
  return sharp(baseBuf).composite([{ input: svgToPng(svg, fontOpt), left: 0, top: 0 }]).png().toBuffer();
}

async function _renderFlyerTemplate({ style, text = {}, brand = {}, heroBuffer, logoBuffer = null, subjectBox = null, fontColor = null, logoPosition = null, contactOverride = null, bg = null, quoteAlign = '', quotePosition = '', markColor = '', quoteTextColor = '', attributionColor = '', companyNameColor = '' }) {
  const template = STYLE_TO_TEMPLATE[style] || 'news';
  const brandName = brand?.name || '';
  const accent = readableAccent(brand?.branding?.colors?.accent);
  const affiliation = brand?.branding?.affiliation || '';
  const fonts = fontStacksFor(brand);
  const fontOpt = resvgFontFor(`${fonts.serif}, ${fonts.sans}`);
  // Brief footer contact: a customer override (any string, "" = hide) wins;
  // otherwise auto-derive from the brand (name · phone, else website).
  const contact = (contactOverride != null) ? String(contactOverride) : (() => {
    const c = brand?.contact || {};
    if (c.phone) return `${firstName(c.fullName) || brandName} · ${c.phone}`.trim();
    return cleanUrl(brand?.branding?.website || '');
  })();
  // Brief uses the raw hero as a small inset; every other template composites on
  // a full-bleed cover, reframed (when the vision subjectBox says so) to keep the
  // subject clear of the text / Event card.
  let out;
  if (template === 'brief') {
    out = await renderBrief({ hero: heroBuffer, text, brandName, accent, contact, fontColor, bg, fonts, fontOpt });
  } else {
    const plan = reframePlan(style, subjectBox);
    const cover = plan ? await coverHeroLift(heroBuffer, plan.zoom, plan.vpos) : await coverHero(heroBuffer);
    const common = { cover, text, brandName, accent, fontColor, logoPosition, fonts, fontOpt };
    switch (template) {
      case 'feature': out = await renderFeature({ ...common, logoBuffer }); break;
      case 'quote':   out = await renderQuote({ ...common, logoBuffer, quoteAlign, quotePosition, markColor, quoteTextColor, attributionColor, companyNameColor }); break;
      case 'event':   out = await renderEvent({ ...common, logoBuffer, subjectBox }); break;
      case 'news':
      default:        out = await renderNews({ ...common, logoBuffer }); break;
    }
  }
  // Common bottom attribution across all 5 templates (no-op when unset).
  return stampAffiliation(out, affiliation, fonts.sans, fontOpt);
}

export const __test = {
  STYLE_TO_TEMPLATE, readableAccent, FONT_FILES, CURATED_ACCENT, formatFlyerPrice, logoBadge, logoHasTransparency,
  // #553: geometry, so a test can assert the affiliation clears y ≈ 1024.
  layoutAffiliation, AFFIL_LAST_BASELINE, AFFIL_SIDE,
  // #673: the Event card's calmer-half comparison.
  zoneDetail,
};

// ── Shared text-engine primitives (reused by the reel caption renderer, #316) ─
// The reel finisher renders on-screen captions as transparent PNGs using the
// SAME resvg setup as the flyer overlays — bundled brand fonts + the critical
// `loadSystemFonts:false` perf lesson (a fontconfig scan per render turned a
// ~1s composite into minutes on the OCI box). Re-exported so there is ONE text
// styling engine for flyers AND reels (issue #316 clarification: resvg =
// stylist, ffmpeg = compositor).
export { RESVG_FONT, esc, HALO, relLum, SANS, SERIF };

/**
 * Bump when a change here alters the pixels of text drawn with the shared
 * primitives above or below (fonts, halo, ink, wrap, logo badge). A carousel
 * slide's stored bake key carries it (`carouselRenderer.js` slideBakeKey), so
 * a bump re-renders each carousel's whole set on its next edit instead of
 * mixing the old look with the new.
 */
export const TEXT_RENDER_VERSION = 3;

// #383 — the post text-on-image overlay renderer (src/flyers/postOverlay.js)
// reuses the SAME legibility primitives so there is ONE auto-ink + glyph-halo +
// word-wrap engine for flyers AND post overlays (no re-invented contrast logic).
// zoneLuminance/pickInk/inkFor accept the hero's native (cw,ch) so the luminance
// clamp lines up with a non-square image.
export { wrap, widthOf, inkFor, pickInk, inkHalo, zoneLuminance, zoneStats, inkForStats };

// The post overlay draws the brand's fonts the way flyers do (#564), with the
// softer shadow and the balanced wrap above. Flyers do not use the last two.
export { fontStacksFor, resvgFontFor, wrapBalanced, inkShadow, overlayInkFor, overlayInkForStats };

// The ONE white logo plate (#332): it hugs the logo's measured aspect ratio, so
// a square mark never sits at the end of a plate sized for a wordmark. The
// carousel content slide draws its badge with it rather than its own rect.
export { logoBadge };

// WCAG relative luminance (linear), the scale `inkForStats` judges on. The
// carousel photo slide picks its brand strip's text colour with it, so the
// contrast rule there is the same arithmetic as the ink rule here.
export { wcagLum };
