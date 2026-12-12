import { z } from "zod";
import type { BrandBrief, ImageWish } from "../port";
import { WRITERS } from "../ai/models";
import { askJson } from "../ai/openrouter";

// Decides what pictures a lot needs when the owner's own photos run short:
// a prompt for an image model and a search for a stock library, per picture.

const SYSTEM =
  "You are the art director at a small social media studio in Australia. A small business needs pictures for its posts and has too few photos of its own, so you decide what each picture shows. Answer with one JSON object and nothing else.";

const wishSchema = z.object({
  pictures: z
    .array(z.object({ ai: z.string().trim().min(10).max(500), stock: z.string().trim().min(2).max(60) }))
    .min(1),
});

function place(brand: BrandBrief): string {
  return brand.understood.find((item) => item.key === "place")?.value ?? "not said";
}

function ask(brand: BrandBrief, thought: string | null, count: number): string {
  const about = thought ?? (brand.steer ? `promoting ${brand.steer}` : null);
  const topic = about ? `The posts are about: "${about}"` : "No topic was given: picture what this business would post about next, from what it sells.";
  return `Business: ${brand.name}, ${brand.category}.
What they sell: ${brand.offers || "not said"}.
Who it is for: ${brand.audience ?? "not said"}.
Where: ${place(brand)}.
${topic}

Return exactly this JSON with ${count} pictures, each a different scene:
{"pictures": [{"ai": "two or three sentences for an image model: the scene, the light, the framing", "stock": "a 2 to 4 word stock photo search"}]}
Rules:
- Each picture shows something this business's customers would recognise: the place, the experience, the product, or the people it serves.
- "ai" never names a real building, monument, artwork, brand or person; describe the setting instead, so the model does not invent a wrong likeness.
- "stock" may name a real place, the way a stock library tags it.
- No words, signs or logos in any picture.`;
}

export async function pictureForReal(input: { brand: BrandBrief; thought: string | null; count: number }): Promise<ImageWish[]> {
  const asked = await askJson(WRITERS, { system: SYSTEM, user: ask(input.brand, input.thought, input.count), maxTokens: 1500, temperature: 0.7, effort: "low" }, (raw) => wishSchema.parse(raw));
  return asked.value.pictures.slice(0, input.count).map((picture) => ({ aiPrompt: picture.ai, stockQuery: picture.stock }));
}
