import type { Lettering } from "./vocabulary";

const SERIF = /serif|playfair|lora|merriweather|cormorant|baskerville|garamond|georgia|times|bodoni|didot|fraunces|crimson/i;

// The lettering a brand's posts use: the owner's choice, or the closest match
// to the font their website uses for headings.
export function letteringOf(chosen: Lettering | null, websiteFont: string | null | undefined): Lettering {
  return chosen ?? (SERIF.test(websiteFont ?? "") && !/sans/i.test(websiteFont ?? "") ? "serif" : "sans");
}
