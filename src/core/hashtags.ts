// Hashtags are kept apart from the caption, without their "#", and joined on
// only when a post goes out.

export const MOST_HASHTAGS = 10;
const TRAILING = /(?:\s*\n\s*(?:#[\p{L}\p{N}_]+\s*)+)+$/u;

export function cleanHashtag(raw: string): string {
  return raw.replace(/^#+/, "").replace(/[^\p{L}\p{N}_]/gu, "").slice(0, 50);
}

// Tags from free text or a list, in order, each once whatever its case.
export function hashtagsFrom(text: string | string[]): string[] {
  const raw = Array.isArray(text) ? text : text.split(/[\s,]+/);
  const seen = new Set<string>();
  return raw.map(cleanHashtag).filter((tag) => tag && !seen.has(tag.toLowerCase()) && seen.add(tag.toLowerCase())).slice(0, MOST_HASHTAGS);
}

// A caption ending in lines of hashtags, split into the caption and its tags.
export function splitHashtags(text: string): { caption: string; hashtags: string[] } {
  const found = text.match(TRAILING)?.[0] ?? "";
  return { caption: text.slice(0, text.length - found.length).trimEnd(), hashtags: hashtagsFrom(found) };
}

export function fullCaption(caption: string, hashtags: string[], extraTags: string[] = []): string {
  const line = [...hashtags.map((tag) => `#${tag}`), ...extraTags].join(" ");
  return line ? `${caption}\n\n${line}` : caption;
}
