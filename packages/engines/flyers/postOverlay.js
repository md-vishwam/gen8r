/**
 * postOverlay.js — text-on-image overlay for campaign POSTS (#383), and the
 * no-photo carousel cover/end.
 *
 * A STRIPPED overlay, not a flyer template: one HEADLINE (+ optional SUBLINE)
 * at a chosen band (top / middle / bottom), at the hero's NATIVE aspect ratio —
 * no chrome, no crop, no scrim, no brightness lift. Ink comes from the flyers'
 * zone-aware engine, so there is ONE contrast measurement — without the flyers'
 * lean to white on a light zone (`overlayInkFor`): with only a soft shadow,
 * white at the threshold over a pale ground reads washed out.
 *
 * Why it looks the way it does (owner: the first version "looked cheap"):
 *   - TYPE is the brand's Brand Kit pair (headline face, body face), resolved
 *     exactly as flyers resolve it; unset/unresolvable → the house pair.
 *   - A face is drawn only at a weight it has a FILE for (`familyWeights`):
 *     a display serif with only a Regular is set Regular, never asked for 700
 *     (and gets a stronger shadow floor, being thin). A tie rounds UP.
 *   - Legibility is a SOFT shadow/glow (`inkShadow`), not a stroke outline — an
 *     outline at headline size reads as a meme caption. Its strength follows the
 *     same worst-case contrast as the ink: faint on a calm zone, full on a busy one.
 *   - SIZE follows length (≈ 1/√chars, bounded), so a short line is set large
 *     and a 10-word one still fits; a word wider than the measure shrinks it
 *     further rather than leave the canvas; lines are balanced against orphans.
 *
 * Reversible: the CLEAN original is never touched; the bake is a separate file
 * (/images/{campaignId}/post{i}_overlay.png). Publish uses it only while enabled
 * and `bakedFromUrl` matches the hero (aggregator/publish.js). A bake carries no
 * render version, so one made before a look change keeps that look until the
 * customer saves the overlay again; the carousel's bake key does carry it.
 *
 * Fonts load by explicit file path (RESVG_FONT + the brand's files); NEVER
 * enable a system-font scan (a per-render fontconfig scan was a prod incident
 * on the 1GB box — CLAUDE.md / templateRenderer.js).
 */
import sharp from 'sharp';
import { Resvg } from '@resvg/resvg-js';
import { loadImage } from './compositor.js';
import {
  esc, SANS, SERIF, overlayInkFor, inkShadow, fontStacksFor, resvgFontFor, wrap, wrapBalanced, widthOf,
} from './templateRenderer.js';
import { familyWeights, resolveFontFamily } from './fontRegistry.js';
import { absoluteUrl, put } from '../storage/assetStore.js';

// Type is sized against a 1080 canvas so a smaller hero gets proportionally
// smaller type. The longer side is capped to bound memory on the 1GB box.
const REF = 1080;
const MAX_SIDE = 1440;
const CAP = 0.8; // baseline offset factor from a line's box-top for cap text

// Headline size at REF ≈ HEAD_K/√chars, so the block's AREA stays roughly
// constant: "Diwali sale" hits the max, the 10-word cap lands near the min.
const HEAD_K = 440, HEAD_MAX = 112, HEAD_MIN = 54;
const HEAD_MAX_LINES = 4;
// A word wider than the measure (a hashtag, unspaced CJK) shrinks the headline
// below HEAD_MIN rather than run off the canvas, down to this floor.
const HEAD_FIT_FLOOR = 24;
// The subline never drops under SUB_MIN at REF (≈13px on a 390px phone); a long
// one wraps instead.
const SUB_RATIO = 0.42, SUB_MAX = 42, SUB_MIN = 36;
// A Regular-only headline face (Instrument Serif) is thin: its shadow starts here.
const THIN_FACE_SHADOW_MIN = 0.45;
const HEAD_WEIGHT = 700, SUB_WEIGHT = 600; // wanted; each face gets its nearest real file

export const OVERLAY_POSITIONS = ['top', 'middle', 'bottom'];

/**
 * Bump when a change to `renderPostOverlay` alters what the same inputs render
 * to. A carousel's cover and end are drawn by it, and their stored bake key
 * carries this (`carouselRenderer.js` slideBakeKey), so a bump re-renders them.
 */
export const POST_OVERLAY_RENDER_VERSION = 3;

const HOUSE_FAMILY = { serif: 'Instrument Serif', sans: 'DM Sans' };
// The house faces' weights if the registry cannot see the bundled dir
// (FLYER_FONT_DIRS overriding it): Instrument Serif ships Regular only.
const HOUSE_WEIGHTS = { serif: [400], sans: [400, 500, 700] };

/** The available weight nearest `want`; a tie takes the HEAVIER (600 → 700 over 500). */
function nearestWeight(weights, want) {
  return weights.reduce((best, w) => (Math.abs(w - want) <= Math.abs(best - want) ? w : best), weights[0]);
}

/** The face a slot actually draws with, and the weights it has files for. */
function slotFace(name, stack, houseStack, slot) {
  const brandHit = stack !== houseStack ? resolveFontFamily(name) : null;
  const family = brandHit ? brandHit.family : HOUSE_FAMILY[slot];
  return familyWeights(family) || (brandHit ? [400] : HOUSE_WEIGHTS[slot]);
}

/** Headline size at REF for this headline's length. */
export function headlineSizeFor(text) {
  const chars = Math.max(1, String(text || '').trim().length);
  return Math.max(HEAD_MIN, Math.min(HEAD_MAX, Math.round(HEAD_K / Math.sqrt(chars))));
}

/**
 * Render a text overlay onto a hero photo at its native aspect ratio.
 *
 * @param {object} p
 * @param {string|Buffer} p.heroSource — URL / local path / Buffer of the CLEAN hero
 * @param {string} p.headline — required headline (≤10 words enforced by the route)
 * @param {string} [p.subline] — optional subline (≤12 words)
 * @param {'top'|'middle'|'bottom'} [p.position] — vertical band (default 'middle')
 * @param {object} [p.subjectBox] — optional {x,y,w,h} subject bbox in 1080-canvas
 *        coords (Campaign.posts[].flyerSubjectBox); the block nudges to avoid it
 * @param {string} [p.fontColor] — optional hex override; else zone-aware auto ink
 * @param {{headline?:string, body?:string}} [p.fonts] — Brand Kit font names
 *        (brand.branding.fonts); unset/unresolvable → the house pair
 * @param {string} [p.accent] — accepted for parity; unused (no accent furniture)
 * @returns {Promise<{ pngBuffer: Buffer, width: number, height: number }>}
 */
export async function renderPostOverlay({
  heroSource,
  headline,
  subline = '',
  position = 'middle',
  subjectBox = null,
  fontColor = null,
  fonts = null,
  accent = null,
}) {
  void accent;
  const head = String(headline || '').trim();
  const sub = String(subline || '').trim();
  const pos = OVERLAY_POSITIONS.includes(position) ? position : 'middle';

  const heroBuffer = await loadImage(heroSource);
  const meta = await sharp(heroBuffer).metadata();
  let cw = meta.width || REF;
  let ch = meta.height || REF;
  // Downscale (never upscale) so the longer side ≤ MAX_SIDE, aspect preserved.
  const longest = Math.max(cw, ch);
  if (longest > MAX_SIDE) {
    const k = MAX_SIDE / longest;
    cw = Math.max(1, Math.round(cw * k));
    ch = Math.max(1, Math.round(ch * k));
  }
  // An INTERMEDIATE, never stored, so it is written uncompressed: the output's
  // bytes depend on its pixels and metadata only (asserted in the functional
  // tests). An 8-bit PNG already at (cw,ch) — a carousel slide canvas — is
  // used as it is rather than decoded and re-encoded.
  const cover = (meta.format === 'png' && meta.depth === 'uchar' && meta.width === cw && meta.height === ch)
    ? heroBuffer
    : await sharp(heroBuffer).resize(cw, ch, { fit: 'fill' }).png({ compressionLevel: 0 }).toBuffer();

  const f = fonts || {};
  const { serif, sans } = fontStacksFor({ branding: { fonts: f } });
  const headWeights = slotFace(f.headline, serif, SERIF, 'serif');
  const headWeight = nearestWeight(headWeights, HEAD_WEIGHT);
  const subWeight = nearestWeight(slotFace(f.body, sans, SANS, 'sans'), SUB_WEIGHT);

  // Scale off the SHORTER side so a tall portrait doesn't get oversized text.
  const scale = Math.max(0.5, Math.min(1.25, Math.min(cw, ch) / REF));
  const M = Math.round(72 * scale);
  const maxW = Math.max(40, cw - 2 * M);
  const padY = Math.round(ch * 0.06);

  // Length decides the size. Too many lines shrinks it to headMin; ANY line
  // wider than the measure (one long word) keeps shrinking to the fit floor.
  // Settled with the plain greedy wrap — each measure is a resvg instance —
  // and balanced once, at the final size (balancing never widens a line).
  let HEAD = Math.round(headlineSizeFor(head) * scale);
  const headMin = Math.round(HEAD_MIN * 0.8 * scale);
  const fitFloor = Math.round(HEAD_FIT_FLOOR * scale);
  const headOpts = () => ({ size: HEAD, family: serif, weight: headWeight });
  for (;;) {
    const lines = await wrap(head, headOpts(), maxW);
    let widest = 0;
    for (const ln of lines) widest = Math.max(widest, await widthOf(ln, headOpts()));
    if (widest > maxW && HEAD > fitFloor) {
      HEAD = Math.max(fitFloor, Math.min(HEAD - 1, Math.floor(HEAD * maxW / widest)));
    } else if (lines.length > HEAD_MAX_LINES && HEAD > headMin) {
      HEAD = Math.max(headMin, Math.round(HEAD * 0.9));
    } else break;
  }
  const headLines = await wrapBalanced(head, headOpts(), maxW);
  const SUB = Math.round(Math.max(SUB_MIN, Math.min(SUB_MAX, HEAD / scale * SUB_RATIO)) * scale);
  const subLines = sub ? await wrapBalanced(sub, { size: SUB, family: sans, weight: subWeight }, maxW) : [];
  const lhH = Math.round(HEAD * 1.1);
  const lhS = Math.round(SUB * 1.32);
  const gap = sub ? Math.round(HEAD * 0.32) : 0;
  const blockH = headLines.length * lhH + (subLines.length ? gap + subLines.length * lhS : 0);

  let blockTop;
  if (pos === 'top') blockTop = padY;
  else if (pos === 'bottom') blockTop = ch - padY - blockH;
  else blockTop = Math.round((ch - blockH) / 2);

  // Subject-box avoidance (best-effort): flyerSubjectBox is in 1080-canvas
  // coords. On overlap, nudge above the subject, else below — never crop/scrim.
  if (subjectBox && typeof subjectBox.y === 'number' && typeof subjectBox.h === 'number') {
    const sTop = (subjectBox.y / REF) * ch;
    const sBot = ((subjectBox.y + subjectBox.h) / REF) * ch;
    const overlaps = !(blockTop + blockH < sTop || blockTop > sBot);
    if (overlaps) {
      const above = sTop - padY - blockH;
      const below = sBot + padY;
      if (above >= padY) blockTop = above;
      else if (below + blockH <= ch - padY) blockTop = below;
    }
  }
  blockTop = Math.max(0, Math.min(blockTop, Math.max(0, ch - blockH)));

  const zone = { x: M, y: Math.max(0, blockTop - Math.round(10 * scale)), w: maxW, h: blockH + Math.round(20 * scale) };
  const ink = await overlayInkFor(cover, zone, fontColor, cw, ch);
  const thinHead = Math.max(...headWeights) < 600;
  const headShadow = inkShadow(ink, { size: HEAD, id: 'ovHead', minStrength: thinHead ? THIN_FACE_SHADOW_MIN : 0 });
  const subShadow = inkShadow(ink, { size: SUB, id: 'ovSub' });

  const cx = cw / 2;
  let svgText = '';
  headLines.forEach((ln, i) => {
    const baseY = blockTop + i * lhH + HEAD * CAP;
    svgText += `<text x="${cx}" y="${baseY}" text-anchor="middle" font-family="${serif}" font-size="${HEAD}" font-weight="${headWeight}" ${headShadow.attr}>${esc(ln)}</text>`;
  });
  const subTop = blockTop + headLines.length * lhH + gap;
  subLines.forEach((ln, j) => {
    const baseY = subTop + j * lhS + SUB * CAP;
    svgText += `<text x="${cx}" y="${baseY}" text-anchor="middle" font-family="${sans}" font-size="${SUB}" font-weight="${subWeight}" ${subShadow.attr}>${esc(ln)}</text>`;
  });

  const svg = `<svg width="${cw}" height="${ch}" xmlns="http://www.w3.org/2000/svg"><defs>${headShadow.defs}${subShadow.defs}</defs>${svgText}</svg>`;
  const overlayPng = new Resvg(svg, {
    fitTo: { mode: 'width', value: cw }, font: resvgFontFor(`${serif}, ${sans}`), background: 'rgba(0,0,0,0)',
  }).render().asPng();

  const pngBuffer = await sharp(cover).composite([{ input: overlayPng, left: 0, top: 0 }]).png({ quality: 90 }).toBuffer();
  return { pngBuffer, width: cw, height: ch };
}

/**
 * Render + save the overlay to a STABLE per-post file (overwritten each edit).
 * The clean original hero file is never touched — this is a separate variant.
 *
 * @returns {Promise<{ localPath: string, publicUrl: string, width: number, height: number }>}
 */
export async function composeAndSavePostOverlay({ campaignId, postIndex, ...renderOpts }) {
  const { pngBuffer, width, height } = await renderPostOverlay(renderOpts);
  const key = `images/${String(campaignId)}/post${postIndex}_overlay.png`;
  const localPath = await put(key, pngBuffer);
  const publicUrl = absoluteUrl(key);
  return { localPath, publicUrl, width, height };
}
