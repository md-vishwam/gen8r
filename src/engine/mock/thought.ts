// Stands in for the writing call: turns what the customer typed into the few
// words a picture can carry. The real engine writes these; this only cuts.

const HEADLINE_ROOM = 56;
const SUBLINE_ROOM = 60;
const SLIDE_LINE_ROOM = 56;
const LEAD_INS = [
  /^(please\s+)?(can|could) you\s+/i,
  /^(i|we)('d| would)? (want|like|need) to\s+/i,
  /^(thinking (of|about)|let'?s|let us)\s+/i,
  /^(make|create|do|write|post|share|announce|show(ing)? off|showing|posting|sharing)\s+/i,
  /^(a |some |something |an? (new )?)?posts?\s+/i,
  /^(about|on|for|that|saying)\s+/i,
];
const WEAK_ENDINGS = new Set(["a", "an", "the", "of", "for", "in", "on", "at", "to", "and", "or", "with", "our", "we", "is", "are", "from", "by", "this", "that", "your", "my", "have", "has", "just", "because"]);
const PLAIN_WORDS = new Set([...WEAK_ENDINGS, "will", "they", "them", "their", "there", "here", "about", "every", "some", "more", "into", "over", "been", "were", "what", "when", "which", "think"]);
const OFFER_WORDS = new Set(["free", "sale"]);
const CONNECTORS = new Set(["for", "with", "because", "and", "at", "on", "in", "to", "from", "by", "that", "which", "when", "while", "so", "but"]);
const FEWEST_WORDS_KEPT = 3;

export type ShapedThought = { said: string; headline: string; emphasis: string; rest: string; lines: string[] };

function tidy(text: string): string {
  const flat = text.replace(/\s+/g, " ").trim().replace(/[\s.,;:!]+$/, "");
  return flat.charAt(0).toUpperCase() + flat.slice(1);
}

// People address the tool before they say the thing. The thing starts after.
function withoutLeadIn(text: string): string {
  const stripped = LEAD_INS.reduce((left, pattern) => left.replace(pattern, ""), text.trim());
  return stripped.length >= 3 ? stripped : text;
}

function leadingWords(text: string, room: number): string {
  const kept: string[] = [];
  for (const word of text.split(" ")) {
    if ([...kept, word].join(" ").length > room) break;
    kept.push(word);
  }
  // A cut reads best where a new phrase would have begun.
  for (let index = kept.length - 1; index >= FEWEST_WORDS_KEPT; index -= 1) {
    if (CONNECTORS.has(kept[index].toLowerCase())) {
      kept.length = index;
      break;
    }
  }
  while (kept.length > 1 && WEAK_ENDINGS.has(kept[kept.length - 1].toLowerCase())) kept.pop();
  return kept.join(" ");
}

// A figure carries an offer, so it wins. Then an offer word, then a name,
// then the longest telling word.
function emphasisIn(headline: string): string {
  const words = headline.split(" ").map((word) => word.replace(/^[^\p{L}\p{N}$]+|[^\p{L}\p{N}%]+$/gu, ""));
  const figure = words.find((word) => /\d/.test(word));
  const offer = words.find((word) => OFFER_WORDS.has(word.toLowerCase()));
  const name = words.slice(1).find((word) => /^\p{Lu}\p{Ll}{2,}/u.test(word));
  const telling = words.filter((word) => word.length >= 4 && !PLAIN_WORDS.has(word.toLowerCase()));
  const longest = telling.reduce((best, word) => (word.length > best.length ? word : best), "");
  return figure ?? offer ?? name ?? longest;
}

export function shapeThought(thought: string): ShapedThought {
  const typed = withoutLeadIn(thought);
  const whole = tidy(typed);
  const clauses = whole.split(/(?<=[.!?])\s+|\s+[–—-]\s+|[,;:]\s+/).map(tidy).filter(Boolean);
  const first = clauses[0] ?? whole;
  const headline = whole.length <= HEADLINE_ROOM ? whole : first.length <= HEADLINE_ROOM ? first : leadingWords(first, HEADLINE_ROOM - 4);
  const after = tidy(whole.slice(headline.length).replace(/^[\s.,;:!?–—-]+/, ""));
  const ending = whole.endsWith("?") ? "" : typed.trim().endsWith("!") ? "!" : ".";
  return {
    said: `${whole}${ending}`,
    headline,
    emphasis: emphasisIn(headline),
    rest: after.length > 0 && after.length <= SUBLINE_ROOM ? after : "",
    lines: headline === whole ? [] : clauses.slice(1).filter((clause) => clause.length <= SLIDE_LINE_ROOM),
  };
}
