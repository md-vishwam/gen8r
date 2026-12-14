import { z } from "zod";
import type { BrandBrief, PhotoBrief, PicturePlan } from "../port";
import { WRITERS } from "../ai/models";
import { askJson } from "../ai/openrouter";

// Plans the pictures for one lot: what each picture shows, as a prompt for an
// image model and a search for a stock library, and, for an idea about a real
// place, which of the owner's own photos show that place.

const SYSTEM =
  "You are the art director at a small social media studio in Australia. You decide what the pictures in a small business's posts show. Answer with one JSON object and nothing else.";

const planSchema = z.object({
  place: z.string().trim().min(2).max(80).nullable().catch(null),
  ownFits: z.array(z.number().int().min(1)).catch([]),
  pictures: z
    .array(z.object({ ai: z.string().trim().min(10).max(500), stock: z.string().trim().min(2).max(60) }))
    .min(1),
});

function item(brand: BrandBrief, key: string): string | undefined {
  return brand.understood.find((entry) => entry.key === key)?.value;
}

// Who appears in the pictures: the owner's own words first.
function customers(brand: BrandBrief): string {
  const said = [item(brand, "customers"), brand.profile?.audience].find(Boolean);
  return said ?? (brand.audience ? `mostly ${brand.audience}` : "not said");
}

function ownBlock(own: PhotoBrief[]): string {
  const lines = own.map((photo, index) => `Photo ${index + 1}: ${photo.notes ? `${photo.notes.description} Tags: ${photo.notes.tags.join(", ")}.` : "not described."}`);
  return `The owner's own photos:\n${lines.join("\n")}`;
}

const TOPIC_RULES = `- "place" is the real, named destination, landmark or site the topic is about, by its usual name (for example "Mount Kailash"). A country or a region alone is not a place. null when the topic names none.
- "ownFits" lists the numbers of the owner's photos that clearly show that place; [] when none do or when "place" is null.
- Every picture is about the topic: a different view of it, such as the place itself, the journey or experience, the people taking part, a close moment or detail.
- Never an office, meeting, desk, laptop or planning scene unless the topic is about one.`;

const OPEN_RULES = `- "place" is null and "ownFits" is [].
- Each picture shows something this business's customers would recognise: the place, the experience, the product, or the people it serves.`;

function ask(input: { brand: BrandBrief; thought: string | null; count: number; own: PhotoBrief[] }): string {
  const { brand, thought } = input;
  const topic = thought ? `The posts are about: "${thought}"` : "No topic was given: picture what this business would post about this week, from what it sells.";
  const parts = [
    `Business: ${brand.name}, ${brand.category}.
What they sell: ${brand.offers || "not said"}.
Their customers: ${customers(brand)}.
Where they are based and work: ${item(brand, "place") ?? "not said"}.
${topic}`,
  ];
  if (thought && input.own.length > 0) parts.push(ownBlock(input.own));
  parts.push(`Return exactly this JSON with ${input.count} pictures, each a different scene:
{"place": "the real place or null", "ownFits": [1], "pictures": [{"ai": "two or three sentences for an image model: the scene, the people, the light, the framing", "stock": "a 2 to 4 word stock photo search"}]}
Rules:
${thought ? TOPIC_RULES : OPEN_RULES}
- Any people look like this business's customers and suit the activity: their community or background, their ages and what they would wear. If the topic names other people, the topic wins.
- "ai" may name a famous place or natural landmark, so the image model draws it as it really is. It never names a real person, brand or logo, or the business's own premises; describe those instead.
- "stock" names the real place when the picture shows one, the way a stock library tags it.
- No words, signs or logos in any picture.`);
  return parts.join("\n\n");
}

export async function pictureForReal(input: { brand: BrandBrief; thought: string | null; count: number; own: PhotoBrief[] }): Promise<PicturePlan> {
  const asked = await askJson(WRITERS, { system: SYSTEM, user: ask(input), maxTokens: 1500, temperature: 0.7, effort: "low", task: "picture_ideas" }, (raw) => planSchema.parse(raw));
  const plan = asked.value;
  const place = input.thought ? plan.place : null;
  const ownFits = place ? plan.ownFits.flatMap((number) => input.own[number - 1]?.id ?? []) : [];
  return { place, ownFits, wishes: plan.pictures.slice(0, input.count).map((picture) => ({ aiPrompt: picture.ai, stockQuery: picture.stock })) };
}
