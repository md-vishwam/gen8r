import type { ImageStyle } from "@/core/vocabulary";
import { spent } from "../ai/meter";
import { IMAGE_MAKERS } from "../ai/models";

// Makes one picture with an image model through OpenRouter. With an anchor
// photo the model builds the scene around the owner's real subject.

const ENDPOINT = "https://openrouter.ai/api/v1/chat/completions";
const WAIT_MS = 90_000;

const STYLE_WORDS: Record<ImageStyle, string> = {
  photo: "A photorealistic photograph in natural light, as shot on a good camera, with true colours.",
  illustration: "A flat, modern editorial illustration with simple shapes and a calm palette.",
  auto: "",
};
const ALWAYS = "Portrait 4:5 framing. No words, letters, numbers, logos or watermarks anywhere in the picture. Leave a calm area at the top or bottom where a headline can sit.";
const AROUND_ANCHOR = "The attached photo is the subject. Keep it recognisable, exactly as it really looks, and build the scene around it.";

type Answer = { choices?: { message?: { images?: { image_url?: { url?: string } }[]; content?: unknown } }[]; usage?: { prompt_tokens?: number; completion_tokens?: number; cost?: number } };

// Image models put the picture in "images", or sometimes among content parts.
function pictureIn(body: Answer): string | null {
  const message = body.choices?.[0]?.message;
  const fromImages = message?.images?.find((image) => image.image_url?.url)?.image_url?.url;
  if (fromImages) return fromImages;
  const parts = Array.isArray(message?.content) ? (message.content as { image_url?: { url?: string } }[]) : [];
  return parts.find((part) => part.image_url?.url)?.image_url?.url ?? null;
}

async function bytesOf(url: string): Promise<Buffer> {
  if (url.startsWith("data:")) return Buffer.from(url.slice(url.indexOf(",") + 1), "base64");
  const response = await fetch(url, { signal: AbortSignal.timeout(WAIT_MS) });
  if (!response.ok) throw new Error(`The picture could not be fetched: ${response.status}`);
  return Buffer.from(await response.arrayBuffer());
}

async function makeWith(model: string, text: string, anchor: Buffer | null): Promise<Buffer> {
  const content = anchor ? [{ type: "text", text }, { type: "image_url", image_url: { url: `data:image/jpeg;base64,${anchor.toString("base64")}` } }] : text;
  const response = await fetch(ENDPOINT, {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`, "Content-Type": "application/json", "X-Title": "Gen8r" },
    body: JSON.stringify({ model, modalities: ["image", "text"], messages: [{ role: "user", content }], image_config: { aspect_ratio: "4:5" }, usage: { include: true } }),
    signal: AbortSignal.timeout(WAIT_MS),
  });
  if (!response.ok) throw new Error(`${model} answered ${response.status}: ${(await response.text().catch(() => "")).slice(0, 200)}`);
  const body = (await response.json()) as Answer;
  spent({ task: "make_picture", model, promptTokens: body.usage?.prompt_tokens ?? 0, completionTokens: body.usage?.completion_tokens ?? 0, costUsd: body.usage?.cost ?? null });
  const url = pictureIn(body);
  if (!url) throw new Error(`${model} answered without a picture`);
  return bytesOf(url);
}

export async function makeImageForReal(input: { prompt: string; style: ImageStyle; anchor: Buffer | null }): Promise<Buffer | null> {
  const text = [STYLE_WORDS[input.style], input.prompt, ALWAYS, input.anchor ? AROUND_ANCHOR : ""].filter(Boolean).join(" ");
  for (const model of IMAGE_MAKERS) {
    try {
      return await makeWith(model, text, input.anchor);
    } catch (error) {
      console.warn(`[images] trying the next model after ${(error as Error).message.slice(0, 300)}`);
    }
  }
  return null;
}
