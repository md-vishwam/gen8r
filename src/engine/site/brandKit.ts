import type { CheerioAPI } from "cheerio";

// Name, logo, colours and fonts read off a website's own markup and styles.
// Carried over from the old platform's brand reader, which settled most of
// these rules against real small-business sites.

export type BrandKit = { name: string | null; logoUrl: string | null; colours: string[]; fonts: { headline: string | null; body: string | null } };

const ICON_FONTS = /material|fontawesome|font awesome|fa-|dashicons|glyphicons|icomoon|feather|eicons|elementor/i;
// Colours website themes ship with: WordPress, Astra and Elementor defaults.
// A site that never changed them did not choose them, so they say nothing.
const THEME_DEFAULTS = new Set([
  "#007CBA", "#006BA1", "#005A87", "#0693E3", "#9B51E0", "#CF2E2E", "#FF6900", "#FCB900", "#7BDCB5", "#00D084", "#8ED1FC", "#F78DA7",
  "#0274BE", "#046BD2", "#045CB4", "#1E293B", "#334155", "#475569", "#6EC1E4", "#54595F", "#61CE70", "#4054B2", "#23A455", "#ABB8C3", "#21759B",
]);
const GENERIC_FONTS = /^(inherit|initial|sans-serif|serif|monospace|system-ui|-apple-system|blinkmacsystemfont|arial|helvetica|times new roman|georgia|verdana|tahoma|segoe ui|roboto)$/i;

// The <title> is usually "Brand | Page" or "Brand - Tagline": keep the brand.
function cleanTitle(raw: string): string | null {
  const collapsed = raw.replace(/\s+/g, " ").trim();
  return collapsed.split(/\s+(?:\||-|–|—|::)\s+/)[0]?.trim() || null;
}

function fromDomain(url: URL): string | null {
  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  if (/^[\d.]+$/.test(host) || host.includes(":")) return null;
  const parts = host.split(".");
  if (parts.length < 2) return null;
  const stem = parts[0];
  return stem.split("-").filter(Boolean).map((token) => token[0].toUpperCase() + token.slice(1)).join(" ") || null;
}

export function brandName($: CheerioAPI, url: URL): string | null {
  const candidates = [
    $('meta[property="og:site_name"]').attr("content"),
    $('meta[name="application-name"]').attr("content"),
    cleanTitle($("title").first().text()),
    fromDomain(url),
  ];
  for (const raw of candidates) {
    const cleaned = raw?.replace(/\s+/g, " ").trim();
    if (cleaned && cleaned.length <= 80) return cleaned;
  }
  return null;
}

// An <img> that calls itself a logo beats og:image and favicons, which are
// usually a hero photo or a tiny square.
export function logoUrl($: CheerioAPI, url: URL): string | null {
  const named: string[] = [];
  $("img").each((_, element) => {
    const image = $(element);
    const src = image.attr("src") || image.attr("data-src") || "";
    const signals = `${src} ${image.attr("alt") ?? ""} ${image.attr("class") ?? ""} ${image.attr("id") ?? ""}`;
    if (src && /logo/i.test(signals)) named.push(src);
  });
  $('[class*="logo"], [id*="logo"]').each((_, element) => {
    const src = $(element).find("img").attr("src");
    if (src) named.push(src);
  });
  const fallbacks = [
    $('link[rel="apple-touch-icon"]').attr("href"),
    $('link[rel="icon"][type="image/svg+xml"]').attr("href"),
    $('link[rel="icon"][type="image/png"]').attr("href"),
    $('link[rel="icon"]').attr("href"),
  ];
  const first = [...named, ...fallbacks].find((candidate) => candidate && !candidate.startsWith("data:"));
  if (!first) return null;
  try {
    return new URL(first, url).toString();
  } catch {
    return null;
  }
}

// Greys, near-blacks and near-whites are text and background, not brand.
function isGrey(hex: string): boolean {
  const [r, g, b] = [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16));
  return Math.max(r, g, b) - Math.min(r, g, b) < 20 || Math.max(r, g, b) < 48 || Math.min(r, g, b) > 230;
}

function expand(hex: string): string {
  const digits = hex.slice(1);
  return `#${(digits.length === 3 ? [...digits].map((digit) => digit + digit).join("") : digits.slice(0, 6)).toUpperCase()}`;
}

// Colours the site names as its brand come first, then the most used ones.
// Greys, black and white are never brand colours for this purpose.
export function brandColours($: CheerioAPI, css: string): string[] {
  const named: string[] = [];
  const theme = $('meta[name="theme-color"]').attr("content");
  if (theme && /^#[0-9a-f]{3,8}$/i.test(theme)) named.push(expand(theme));
  for (const match of css.matchAll(/--[\w-]*(?:primary|brand|accent|main|secondary|theme)[\w-]*\s*:\s*(#[0-9a-fA-F]{3,8})\b/g)) named.push(expand(match[1]));

  const counts = new Map<string, number>();
  const inline = $("[style]").map((_, element) => $(element).attr("style") ?? "").get().join("\n");
  for (const match of `${css}\n${inline}`.matchAll(/#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/g)) {
    const hex = expand(`#${match[1]}`);
    if (!isGrey(hex) && !THEME_DEFAULTS.has(hex)) counts.set(hex, (counts.get(hex) ?? 0) + 1);
  }
  const frequent = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([hex]) => hex);
  return [...new Set([...named.filter((hex) => !isGrey(hex) && !THEME_DEFAULTS.has(hex)), ...frequent])].slice(0, 6);
}

function firstFamily(value: string): string | null {
  const family = value.split(",")[0]?.replace(/["']/g, "").trim();
  if (!family || family.startsWith("var(") || GENERIC_FONTS.test(family) || ICON_FONTS.test(family)) return null;
  return family;
}

// Google Fonts links say which families a site loads; heading and body rules
// in its CSS say which goes where.
export function brandFonts($: CheerioAPI, css: string): BrandKit["fonts"] {
  const loaded: string[] = [];
  $('link[href*="fonts.googleapis.com"]').each((_, element) => {
    const href = $(element).attr("href") ?? "";
    // Older links list families as "Montserrat:300,400|Poppins"; newer ones repeat family=.
    for (const match of href.matchAll(/family=([^&]+)/g)) {
      for (const part of decodeURIComponent(match[1]).split("|")) {
        const family = part.split(":")[0].replace(/\+/g, " ").trim();
        if (family && !ICON_FONTS.test(family)) loaded.push(family);
      }
    }
  });
  const ruleFont = (selector: RegExp) => {
    for (const rule of css.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
      if (!selector.test(rule[1])) continue;
      const declared = /font-family\s*:\s*([^;]+)/i.exec(rule[2]);
      const family = declared ? firstFamily(declared[1]) : null;
      if (family) return family;
    }
    return null;
  };
  const headline = ruleFont(/(^|[\s,])h[12]\b/) ?? loaded[0] ?? null;
  const body = ruleFont(/(^|[\s,])(body|p)\b/) ?? loaded.find((family) => family !== headline) ?? loaded[0] ?? null;
  return { headline, body };
}
