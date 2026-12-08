import { load, type CheerioAPI } from "cheerio";
import { brandColours, brandFonts, brandName, logoUrl, type BrandKit } from "./brandKit";
import { safeFetch, websiteUrl } from "./safeFetch";

// Reads a business's website the way a new marketer would on day one: the
// home page and the few pages that say what they do, who for, and how to reach
// them. No AI here; this gathers what the understanding step reasons over.

export type SitePage = { url: string; title: string; text: string };
export type Business = {
  description: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  areaServed: string | null;
  priceRange: string | null;
};
export type SiteReading = BrandKit & { url: string; pages: SitePage[]; business: Business; socials: Record<string, string> };

const HTML = /text\/html|application\/xhtml/i;
const CSS = /text\/css/i;
const PAGE_BYTES = 2 * 1024 * 1024;
const CSS_BYTES = 512 * 1024;
const EXTRA_PAGES = 4;
const PAGE_CHARS = 4000;

// Where a small business usually says what it does. Higher scores are read first.
const PAGE_SIGNALS: [RegExp, number][] = [
  [/about|our-story|story|who-we-are|team/i, 5],
  [/services|what-we-do|offer|packages|menu|tours|products|pricing|prices|collections?|treatments|classes/i, 4],
  [/contact|location|find-us|visit/i, 3],
  [/reviews|testimonials|faq/i, 2],
];
const SKIP = /\.(pdf|jpe?g|png|gif|webp|svg|zip|mp4|docx?)$|\/(wp-admin|wp-login|cart|checkout|account|login|signin|privacy|terms|cookie|tag|category|author|feed)\b|\/(blog|news|posts?)\/.+/i;

function sameSite(a: URL, b: URL): boolean {
  return a.hostname.replace(/^www\./, "") === b.hostname.replace(/^www\./, "");
}

// The same page reached over http and https, or with and without a slash.
function pageKey(url: URL | string): string {
  const parsed = new URL(url);
  return `${parsed.hostname.replace(/^www\./, "")}${parsed.pathname.replace(/\/+$/, "")}`;
}

function pickPages($: CheerioAPI, home: URL): URL[] {
  const scored = new Map<string, { score: number; url: URL }>();
  $("a[href]").each((_, element) => {
    let target: URL;
    try {
      target = new URL($(element).attr("href") ?? "", home);
    } catch {
      return;
    }
    target.hash = "";
    target.search = "";
    if (!sameSite(target, home) || target.pathname === "/" || target.pathname === home.pathname || SKIP.test(target.pathname)) return;
    const signal = `${target.pathname} ${$(element).text()}`;
    const score = PAGE_SIGNALS.reduce((best, [pattern, points]) => (pattern.test(signal) ? Math.max(best, points) : best), 0);
    const key = pageKey(target);
    if (key === pageKey(home)) return;
    if (score > (scored.get(key)?.score ?? 0)) scored.set(key, { score, url: target });
  });
  return [...scored.values()].sort((a, b) => b.score - a.score).slice(0, EXTRA_PAGES).map((page) => page.url);
}

// Text a person would read, one block per line, without menus and scripts.
function pageText($: CheerioAPI): string {
  $("script, style, noscript, svg, iframe, form, nav").remove();
  const lines = $("h1, h2, h3, h4, p, li, address, blockquote, figcaption, dt, dd, td")
    .map((_, element) => $(element).text().replace(/\s+/g, " ").trim())
    .get()
    .filter((line) => line.length > 2);
  return [...new Set(lines)].join("\n");
}

function asText(value: unknown): string | null {
  if (typeof value === "string") return value.trim() || null;
  if (Array.isArray(value)) return value.map(asText).filter(Boolean).join(", ") || null;
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    if (record["@type"] === "PostalAddress") {
      return ["streetAddress", "addressLocality", "addressRegion", "postalCode", "addressCountry"].map((key) => asText(record[key])).filter(Boolean).join(", ") || null;
    }
    return asText(record.name);
  }
  return null;
}

// Many sites carry a machine-readable card about the business (schema.org).
// It is the most reliable place for an address, a phone number and socials.
function businessCard($: CheerioAPI): { business: Business; sameAs: string[] } {
  const found: Record<string, unknown>[] = [];
  $('script[type="application/ld+json"]').each((_, element) => {
    try {
      const parsed = JSON.parse($(element).text()) as unknown;
      const items = Array.isArray(parsed) ? parsed : [parsed];
      for (const item of items as Record<string, unknown>[]) found.push(...(Array.isArray(item["@graph"]) ? (item["@graph"] as Record<string, unknown>[]) : [item]));
    } catch {
      // A broken card is skipped; the page text still says the same things.
    }
  });
  const card = found.find((item) => /Business|Organization|Store|Restaurant|Agency|Service|Place/i.test(String(item["@type"] ?? ""))) ?? {};
  const sameAs = Array.isArray(card.sameAs) ? (card.sameAs as unknown[]).filter((link): link is string => typeof link === "string") : [];
  return {
    sameAs,
    business: {
      description: asText(card.description),
      phone: asText(card.telephone),
      email: asText(card.email),
      address: asText(card.address),
      areaServed: asText(card.areaServed),
      priceRange: asText(card.priceRange),
    },
  };
}

const SOCIALS: [string, RegExp][] = [
  ["instagram", /instagram\.com\/(?!p\/|reel\/|explore\/|stories\/)([A-Za-z0-9._]{1,30})/i],
  ["facebook", /facebook\.com\/(?!sharer|share|dialog)([A-Za-z0-9.\-]{2,})/i],
  ["tiktok", /tiktok\.com\/@([A-Za-z0-9._]{2,})/i],
  ["linkedin", /linkedin\.com\/(company\/[A-Za-z0-9\-_%]+)/i],
  ["youtube", /youtube\.com\/(@[A-Za-z0-9._\-]+|channel\/[A-Za-z0-9_\-]+)/i],
];

function socialLinks($: CheerioAPI, extra: string[]): Record<string, string> {
  const links = [...$("a[href]").map((_, element) => $(element).attr("href") ?? "").get(), ...extra];
  const found: Record<string, string> = {};
  for (const [network, pattern] of SOCIALS) {
    const match = links.map((link) => pattern.exec(link)).find(Boolean);
    if (match) found[network] = match[1].replace(/\/$/, "");
  }
  return found;
}

async function styles($: CheerioAPI, home: URL): Promise<string> {
  const inline = $("style").map((_, element) => $(element).text()).get().join("\n");
  const sheets = $('link[rel="stylesheet"][href]')
    .map((_, element) => $(element).attr("href") ?? "")
    .get()
    .map((href) => new URL(href, home))
    .filter((sheet) => sameSite(sheet, home) && !/fonts|icons|awesome|bootstrap|plugins|wp-includes/i.test(sheet.pathname))
    .slice(0, 2);
  const fetched = await Promise.all(sheets.map((sheet) => safeFetch(sheet, CSS, CSS_BYTES).catch(() => null)));
  return [inline, ...fetched.map((sheet) => sheet?.body ?? "")].join("\n");
}

export async function readSite(address: string): Promise<SiteReading> {
  const start = websiteUrl(address);
  const home = await safeFetch(start, HTML, PAGE_BYTES);
  if (!home) throw new Error("The website did not answer with a page");
  const homeUrl = new URL(home.url);
  const $ = load(home.body);
  const { business, sameAs } = businessCard($);
  const kit = { name: brandName($, homeUrl), logoUrl: logoUrl($, homeUrl), socials: socialLinks($, sameAs) };
  const css = await styles($, homeUrl);
  const description = $('meta[name="description"]').attr("content") || $('meta[property="og:description"]').attr("content") || null;
  const extra = pickPages($, homeUrl);
  const others = await Promise.all(extra.map((page) => safeFetch(page, HTML, PAGE_BYTES).catch(() => null)));

  // Two links can redirect to one page, and a page can repeat the others.
  const seen = new Set<string>();
  const read = new Set<string>();
  const pages = [home, ...others.filter((page) => page !== null)].flatMap((page) => {
    if (read.has(pageKey(page.url))) return [];
    read.add(pageKey(page.url));
    const $page = load(page.body);
    const title = $page("title").first().text().trim();
    const fresh = pageText($page).split("\n").filter((line) => !seen.has(line) && seen.add(line));
    return fresh.length > 0 ? [{ url: page.url, title, text: fresh.join("\n").slice(0, PAGE_CHARS) }] : [];
  });
  return {
    ...kit,
    url: homeUrl.toString(),
    colours: brandColours($, css),
    fonts: brandFonts($, css),
    business: { ...business, description: business.description ?? description },
    pages,
  };
}
