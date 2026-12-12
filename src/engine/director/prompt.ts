import type { PieceKind } from "@/core/vocabulary";
import type { BrandBrief, PhotoBrief } from "../port";

// The brief the art director writes a set from: who the business is, what each
// photo shows, and what earlier posts already said.

export const SYSTEM = [
  "You are the art director and copywriter at a small social media studio in Australia.",
  "You plan posts for one small business from its brief and its own photos, the way a good agency would for a client it knows well.",
  "Use Australian English. Answer with one JSON object and nothing else.",
].join(" ");

function brandBlock(brand: BrandBrief): string {
  const profile = brand.profile;
  const item = (key: string) => brand.understood.find((entry) => entry.key === key)?.value;
  const lines = [
    `Business: ${brand.name}, ${brand.category}`,
    `Sells: ${brand.offers}`,
    item("place") && `Where: ${item("place")}`,
    item("difference") && `Sets them apart: ${item("difference")}`,
    profile?.description && `About: ${profile.description}`,
    (profile?.audience || brand.audience) && `Customers: ${[profile?.audience, brand.audience && `mostly ${brand.audience}`].filter(Boolean).join("; ")}`,
    (profile?.voice || brand.voice) && `Voice: ${[profile?.voice, brand.voice].filter(Boolean).join("; ")}`,
    profile?.wordsToUse.length && `Words that suit them: ${profile.wordsToUse.join(", ")}`,
    profile?.wordsToAvoid.length && `Never use: ${profile.wordsToAvoid.join(", ")}`,
    profile?.themes.length && `Post themes: ${profile.themes.join("; ")}`,
    profile?.moments.length && `Moments that bring customers in: ${profile.moments.join(", ")}`,
    profile?.goals.length && `The owner wants more of: ${profile.goals.join("; ")}`,
    profile?.proof.length && `True claims you may use as written: ${profile.proof.map((entry) => entry.fact).join("; ")}`,
    brand.nextAction && `After a post, customers should: ${brand.nextAction}`,
    profile?.howToReach && `How customers get in touch: ${profile.howToReach}`,
    ...brand.answers.map((answer) => `Owner on "${answer.question}": ${answer.answer}`),
  ];
  return lines.filter(Boolean).join("\n");
}

function photoBlock(photos: PhotoBrief[]): string {
  return photos
    .map((photo, index) => {
      const notes = photo.notes;
      if (!notes) return `Photo ${index + 1}: not described; use it only where any photo of their work would do.`;
      return `Photo ${index + 1}: ${notes.description} Main subject: ${notes.subject}. Room for words: ${notes.textRoom}. Mood: ${notes.mood}. Tags: ${notes.tags.join(", ")}.${notes.people ? " Has people." : ""}`;
    })
    .join("\n");
}

// Character limits are what the picture has room for, so they are given as
// characters rather than words.
const MESSAGE = `{ "label": "2 to 4 words naming the occasion or offer, at most 28 characters", "headline": "3 to 7 words, at most 50 characters", "emphasis": "one word copied from the headline", "subline": "one short sentence, at most 65 characters", "punch": "2 to 4 bold words, at most 28 characters", "cta": "the next step, at most 45 characters" }`;

function shape(withReel: boolean): string {
  const reel = withReel
    ? `"reel": { "angle": "", "frames": [ { "photo": 1, "line": "at most 8 words" } ], "caption": "", "hashtags": [] }`
    : `"reel": null`;
  return `Return exactly this JSON:
{
  "photoPost": { "photo": 1, "angle": "one sentence: what this post is about", "message": ${MESSAGE}, "caption": "", "hashtags": [] },
  "carousel": { "cover": 2, "angle": "", "message": ${MESSAGE}, "slides": [ { "photo": 3, "line": "at most 8 words" } ], "caption": "", "hashtags": [] },
  ${reel}
}`;
}

const RULES = `Rules:
- Every piece takes a different angle, drawn from the post themes, the moments and what the owner wants more of. If the owner wants more of something, at least one piece leans that way.
- Words must fit the chosen photo. Never describe what the photo does not show: no "empty room" over a finished setup.
- Never invent facts: no prices, numbers, years, awards, client names or places beyond the brief. The true claims may be used as written.
- Write in the owner's voice. Use the words that suit them where natural; never the words to avoid.
- "photo", "cover" and each slide or frame "photo" is a photo number from the list. Use different photos for different pieces where you can.
- The photo post and the carousel cover carry a headline, so put them on photos with room for words. A photo with no room for words goes in as a carousel slide or a reel frame, where a short line sits along the bottom.
- The carousel has 2 to 4 slides after its cover, each a different photo from the cover, each line saying what that photo shows in the brand's voice.
- The reel has exactly 4 frames that tell a short story in order, such as detail, then wider, then people, then the finished result.
- Every piece has its own caption: 2 to 4 short sentences in the owner's voice, then the next step. At most 2 emojis. No hashtags in the caption.
- Every piece has its own "hashtags": 3 to 5 that real customers would search, mixing the place, the occasion and the service, each without the # sign.
- Do not repeat what earlier posts said.`;

const ONLY_NAME: Record<PieceKind, string> = { photo_post: "photo post", carousel: "carousel", reel: "reel", story: "photo post, shown full screen as a story" };

export function buildPlanPrompt(brand: BrandBrief, photos: PhotoBrief[], said: string[], thought: string | null, withReel: boolean, only: PieceKind | null = null): string {
  const parts = [`The brief:\n${brandBlock(brand)}`, `Their photos:\n${photoBlock(photos)}`];
  if (thought) parts.push(`The owner wants to post about: "${thought}". Every piece is about this. Photo 1 is the one they chose first; lead with it.`);
  else if (brand.steer) parts.push(`The owner wants their next posts to promote ${brand.steer}. Every piece serves that, each from a different angle.`);
  if (said.length > 0) parts.push(`Earlier posts already said:\n${said.map((line) => `- ${line}`).join("\n")}`);
  if (brand.worked.length > 0) parts.push(`What did best lately:\n${brand.worked.map((line) => `- ${line}`).join("\n")}\nLean into what made these work, in new words.`);
  parts.push(`Plan one set: a photo post, a carousel${withReel ? " and a reel" : ""}.`);
  if (only) parts.push(`The owner will only use the ${ONLY_NAME[only]}, so it gets your best photos and words. Still return the whole JSON.`);
  return `${parts.join("\n\n")}\n\n${RULES}\n\n${shape(withReel)}`;
}
