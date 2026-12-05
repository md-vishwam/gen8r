// Works out the My colour theme from one brand colour, so every customer
// colour gets readable text without anyone choosing shades by hand.
export const LOOK_ROLES = ["page", "text", "quiet", "panel", "action", "action-text", "line", "hairline", "problem"] as const;

export type LookVars = Record<`--${(typeof LOOK_ROLES)[number]}`, string>;

type Rgb = [number, number, number];

const WHITE = "#ffffff";
const BLACK = "#000000";
const TEXT_FLOOR = 4.5;
const EDGE_FLOOR = 3;

export function isHexColour(value: string): boolean {
  return /^#[0-9a-f]{6}$/i.test(value);
}

function toRgb(hex: string): Rgb {
  return [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16)) as Rgb;
}

function toHex(rgb: Rgb): string {
  return `#${rgb.map((part) => Math.round(part).toString(16).padStart(2, "0")).join("")}`;
}

function luminance(hex: string): number {
  const [red, green, blue] = toRgb(hex).map((part) => {
    const unit = part / 255;
    return unit <= 0.03928 ? unit / 12.92 : ((unit + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

export function contrast(first: string, second: string): number {
  const [lighter, darker] = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (lighter + 0.05) / (darker + 0.05);
}

function mix(ink: string, page: string, share: number): string {
  const onto = toRgb(page);
  return toHex(toRgb(ink).map((part, at) => part * share + onto[at] * (1 - share)) as Rgb);
}

export function colourLook(brand: string): LookVars {
  const page = brand.toLowerCase();
  const ink = contrast(WHITE, page) >= contrast(BLACK, page) ? WHITE : BLACK;
  const quiet = mix(ink, page, 0.8);
  const line = mix(ink, page, 0.55);
  return {
    "--page": page,
    "--text": ink,
    "--quiet": contrast(quiet, page) >= TEXT_FLOOR ? quiet : ink,
    "--panel": mix(ink, page, 0.12),
    "--action": ink,
    "--action-text": page,
    "--line": contrast(line, page) >= EDGE_FLOOR ? line : ink,
    "--hairline": mix(ink, page, 0.25),
    "--problem": ink,
  };
}
