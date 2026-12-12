import type { LookSpec, PhotoNotes } from "./shapes";

// Draws a look as an SVG overlay. The spec is a request: this file decides
// sizes and line breaks so text always fits the canvas.

export const CANVAS = { width: 1080, height: 1350 } as const;
export const REEL_CANVAS = { width: 1080, height: 1920 } as const;
// Instagram lays its own name, caption and buttons over the bottom of a reel.
const REEL_SAFE_BOTTOM = 430;
// A story's top carries the account name and progress bars, its bottom the
// reply box, so words keep clear of both.
const STORY_SAFE = { top: 270, bottom: 400 } as const;
const POST_SAFE = { top: 108, bottom: 110 } as const;

type Canvas = { width: number; height: number };

const MARGIN = 84;
const TEXT_WIDTH = CANVAS.width - MARGIN * 2;
const MAX_HEADLINE_LINES = 3;
const CHAR_EM = { serif: 0.43, sans: 0.56 } as const;
const FAMILY = { serif: "Instrument Serif", sans: "DM Sans" } as const;
const INK = {
  dark: { headline: "#2A2420", body: "#3A332E", filter: "glowLight" },
  light: { headline: "#FFFFFF", body: "#F5EEE6", filter: "shadowDark" },
} as const;

const DEFS = `<defs>
  <filter id="glowLight" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur in="SourceAlpha" stdDeviation="8" result="b"/><feFlood flood-color="#ffffff" flood-opacity="0.5"/><feComposite in2="b" operator="in" result="g"/><feMerge><feMergeNode in="g"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  <filter id="shadowDark" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur in="SourceAlpha" stdDeviation="9" result="b"/><feFlood flood-color="#1a0f08" flood-opacity="0.55"/><feComposite in2="b" operator="in" result="g"/><feMerge><feMergeNode in="g"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  <linearGradient id="topFade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FBF8F3" stop-opacity="0.9"/><stop offset="0.62" stop-color="#FBF8F3" stop-opacity="0.58"/><stop offset="1" stop-color="#FBF8F3" stop-opacity="0"/></linearGradient>
  <linearGradient id="floorFade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#140b05" stop-opacity="0"/><stop offset="1" stop-color="#140b05" stop-opacity="0.78"/></linearGradient>
</defs>`;

export function escapeXml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function mix(hex: string, towards: number, amount: number): string {
  const channel = (offset: number) => {
    const value = parseInt(hex.slice(offset, offset + 2), 16);
    return Math.round(value + (towards - value) * amount).toString(16).padStart(2, "0");
  };
  return `#${channel(1)}${channel(3)}${channel(5)}`;
}

function wrap(text: string, maxChars: number): string[] {
  const lines: string[] = [];
  let current = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length > maxChars && current) {
      lines.push(current);
      current = word;
    } else {
      current = candidate;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function fitHeadline(headline: string, font: "serif" | "sans", startSize: number) {
  for (let size = startSize; size >= 56; size -= 8) {
    const lines = wrap(headline, Math.floor(TEXT_WIDTH / (size * CHAR_EM[font])));
    if (lines.length <= MAX_HEADLINE_LINES) return { size, lines };
  }
  const lines = wrap(headline, Math.floor(TEXT_WIDTH / (56 * CHAR_EM[font]))).slice(0, MAX_HEADLINE_LINES);
  return { size: 56, lines };
}

function emphasise(line: string, emphasis: string, color: string, italic: boolean): string {
  const at = emphasis ? line.toLowerCase().indexOf(emphasis.toLowerCase()) : -1;
  if (at < 0) return escapeXml(line);
  const style = italic ? ` font-style="italic"` : "";
  const word = line.slice(at, at + emphasis.length);
  return `${escapeXml(line.slice(0, at))}<tspan${style} fill="${color}">${escapeXml(word)}</tspan>${escapeXml(line.slice(at + emphasis.length))}`;
}

type Block = { height: number; draw: (top: number) => string };

function statementBlock(spec: LookSpec, tone: "dark" | "light", accent: string): Block {
  const word = spec.emphasis || spec.headline;
  const size = Math.min(230, Math.floor(TEXT_WIDTH / (Math.max(word.length, 3) * CHAR_EM.serif)));
  const labelGap = spec.label ? 72 : 0;
  return {
    height: size + labelGap,
    draw: (top) => {
      const wordLine = `<text x="540" y="${top + size * 0.82}" text-anchor="middle" font-family="${FAMILY.serif}" font-style="italic" font-size="${size}" fill="${accent}">${escapeXml(word)}</text>`;
      const label = spec.label
        ? `<text x="540" y="${top + size + 44}" text-anchor="middle" font-family="${FAMILY.sans}" font-weight="700" font-size="24" letter-spacing="8" fill="${INK[tone].headline}">${escapeXml(spec.label)}</text>`
        : "";
      return wordLine + label;
    },
  };
}

function stackedBlock(spec: LookSpec, tone: "dark" | "light", accent: string): Block {
  const centred = spec.treatment !== "editorial";
  const x = centred ? 540 : MARGIN;
  const anchor = centred ? "middle" : "start";
  const { size, lines } = fitHeadline(spec.headline, spec.font, spec.font === "sans" ? 92 : 104);
  const weight = spec.font === "sans" ? 700 : 400;
  const hasRule = spec.treatment === "editorial" || spec.treatment === "grounded";
  const labelHeight = spec.label ? 64 : 0;
  const headlineHeight = lines.length * size * 1.02;
  const ruleHeight = hasRule ? 44 : 14;
  const sublineHeight = spec.subline ? 44 : 0;

  return {
    height: labelHeight + headlineHeight + ruleHeight + sublineHeight,
    draw: (top) => {
      const parts: string[] = [];
      let cursor = top;
      if (spec.label && spec.treatment === "brand") {
        const pillWidth = Math.min(TEXT_WIDTH, spec.label.length * 19 + 64);
        parts.push(`<rect x="${540 - pillWidth / 2}" y="${cursor}" width="${pillWidth}" height="50" rx="25" fill="${spec.accentColor}"/>`);
        parts.push(`<text x="540" y="${cursor + 34}" text-anchor="middle" font-family="${FAMILY.sans}" font-weight="700" font-size="22" letter-spacing="3" fill="#FFFFFF">${escapeXml(spec.label)}</text>`);
      } else if (spec.label) {
        parts.push(`<text x="${x}" y="${cursor + 30}" text-anchor="${anchor}" font-family="${FAMILY.sans}" font-weight="700" font-size="22" letter-spacing="7" fill="${accent}">${escapeXml(spec.label)}</text>`);
      }
      cursor += labelHeight;
      for (const line of lines) {
        parts.push(`<text x="${x}" y="${cursor + size * 0.86}" text-anchor="${anchor}" font-family="${FAMILY[spec.font]}" font-weight="${weight}" font-size="${size}" fill="${INK[tone].headline}">${emphasise(line, spec.emphasis, accent, spec.font === "serif")}</text>`);
        cursor += size * 1.02;
      }
      if (hasRule) {
        const ruleX = centred ? 540 - 40 : MARGIN;
        parts.push(`<rect x="${ruleX}" y="${cursor + 18}" width="80" height="3" fill="${accent}"/>`);
      }
      cursor += ruleHeight;
      if (spec.subline) {
        parts.push(`<text x="${x}" y="${cursor + 30}" text-anchor="${anchor}" font-family="${FAMILY.sans}" font-weight="400" font-size="28" fill="${INK[tone].body}">${escapeXml(spec.subline)}</text>`);
      }
      return parts.join("");
    },
  };
}

function markPill(atTop: boolean, canvas: Canvas = CANVAS, safe: { top: number; bottom: number } = { top: 44, bottom: 92 }): string {
  const y = atTop ? safe.top : canvas.height - safe.bottom;
  return `<g><rect x="${canvas.width - 318}" y="${y}" width="274" height="48" rx="24" fill="#FFFFFF" fill-opacity="0.92"/><text x="${canvas.width - 181}" y="${y + 32}" text-anchor="middle" font-family="${FAMILY.sans}" font-weight="500" font-size="22" fill="#221B2B">Made with Gen8r</text></g>`;
}

// Where words go on a photo: wherever the art director saw room for them.
// A photo with room at both ends, or one never looked at, keeps the default.
export function placementForRoom(room: PhotoNotes["textRoom"] | undefined, otherwise: LookSpec["placement"]): LookSpec["placement"] {
  if (room === "bottom" || room === "none") return "bottom";
  if (room === "top") return "top";
  return otherwise;
}

// A carousel's inner slides wear the cover's look, so the swipe reads as one
// piece: the cover's type and colour, with the slide's own line as its
// headline, placed where that slide's photo has room. The small label stays on
// the cover. A grounded look keeps its words at the bottom on every slide.
export function slideLook(cover: LookSpec, line: string, room: PhotoNotes["textRoom"] | undefined): LookSpec {
  const placement = cover.treatment === "grounded" ? "bottom" : placementForRoom(room, cover.placement);
  return { ...cover, label: "", headline: line, emphasis: "", subline: "", placement };
}

// "tall" draws for a 9 by 16 story, keeping words clear of the story's own
// name bar and reply box.
export function lookSvg(spec: LookSpec, options: { withMark: boolean; tall?: boolean }): string {
  const canvas = options.tall ? REEL_CANVAS : CANVAS;
  const safe = options.tall ? STORY_SAFE : POST_SAFE;
  const atTop = spec.placement === "top";
  const tone = atTop ? "dark" : "light";
  const accent = atTop ? mix(spec.accentColor, 0, 0.18) : mix(spec.accentColor, 255, 0.5);
  const block = spec.treatment === "statement" ? statementBlock(spec, tone, accent) : stackedBlock(spec, tone, accent);
  const top = atTop ? safe.top : canvas.height - safe.bottom - block.height;
  const fadeHeight = Math.min(canvas.height * 0.62, block.height + 260 + (options.tall ? safe.top : 0));
  const fade = atTop
    ? `<rect x="0" y="0" width="${canvas.width}" height="${fadeHeight}" fill="url(#topFade)"/>`
    : `<rect x="0" y="${canvas.height - fadeHeight}" width="${canvas.width}" height="${fadeHeight}" fill="url(#floorFade)"/>`;
  const mark = options.withMark ? (options.tall ? markPill(!atTop, canvas, { top: safe.top - 70, bottom: safe.bottom - 30 }) : markPill(!atTop)) : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${canvas.width}" height="${canvas.height}" viewBox="0 0 ${canvas.width} ${canvas.height}">${DEFS}${fade}<g filter="url(#${INK[tone].filter})">${block.draw(top)}</g>${mark}</svg>`;
}

export function captionStripSvg(line: string, chip: string, options: { withMark: boolean }): string {
  const lines = wrap(line, 30).slice(0, 2);
  const text = lines
    .map((part, index) => `<text x="540" y="${CANVAS.height - 150 + index * 64 - (lines.length - 1) * 64}" text-anchor="middle" font-family="${FAMILY.sans}" font-weight="700" font-size="54" fill="#FFFFFF">${escapeXml(part)}</text>`)
    .join("");
  const chipBox = chip
    ? `<rect x="44" y="44" width="${chip.length * 15 + 44}" height="46" rx="23" fill="#140b05" fill-opacity="0.6"/><text x="66" y="75" font-family="${FAMILY.sans}" font-weight="500" font-size="22" fill="#FFFFFF">${escapeXml(chip)}</text>`
    : "";
  const mark = options.withMark ? markPill(true) : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${CANVAS.width}" height="${CANVAS.height}" viewBox="0 0 ${CANVAS.width} ${CANVAS.height}">${DEFS}<rect x="0" y="${CANVAS.height - 520}" width="${CANVAS.width}" height="520" fill="url(#floorFade)"/><g filter="url(#shadowDark)">${text}</g>${chipBox}${mark}</svg>`;
}

export function endCardSvg(name: string, line: string, ground: string, canvas: Canvas = CANVAS, withMark = false): string {
  const title = fitHeadline(name, "serif", 120);
  const top = Math.round(canvas.height * 0.415);
  const titleText = title.lines
    .map((part, index) => `<text x="540" y="${top + index * title.size * 1.02}" text-anchor="middle" font-family="${FAMILY.serif}" font-size="${title.size}" fill="#FFFFFF">${escapeXml(part)}</text>`)
    .join("");
  const after = top + title.lines.length * title.size * 1.02;
  const mark = withMark
    ? `<text x="540" y="${canvas.height - REEL_SAFE_BOTTOM - 40}" text-anchor="middle" font-family="${FAMILY.sans}" font-weight="500" font-size="28" fill="#FFFFFF" fill-opacity="0.8">Made with Gen8r</text>`
    : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${canvas.width}" height="${canvas.height}" viewBox="0 0 ${canvas.width} ${canvas.height}"><rect width="100%" height="100%" fill="${ground}"/>${titleText}<rect x="500" y="${after - 40}" width="80" height="3" fill="#FFFFFF" fill-opacity="0.7"/><text x="540" y="${after + 40}" text-anchor="middle" font-family="${FAMILY.sans}" font-weight="500" font-size="34" fill="#FFFFFF" fill-opacity="0.92">${escapeXml(line)}</text>${mark}</svg>`;
}

// One storyboard line, drawn on a clear layer the reel fades in over the photo.
export function reelCaptionSvg(line: string): string {
  const { width, height } = REEL_CANVAS;
  const size = 70;
  const lines = wrap(line, 22).slice(0, 3);
  const baseline = height - REEL_SAFE_BOTTOM - 60 - (lines.length - 1) * size * 1.12;
  const text = lines
    .map((part, index) => `<text x="540" y="${baseline + index * size * 1.12}" text-anchor="middle" font-family="${FAMILY.sans}" font-weight="700" font-size="${size}" fill="#FFFFFF">${escapeXml(part)}</text>`)
    .join("");
  const fadeTop = baseline - size - 260;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${DEFS}<rect x="0" y="${fadeTop}" width="${width}" height="${height - fadeTop}" fill="url(#floorFade)"/><g filter="url(#shadowDark)">${text}</g></svg>`;
}
