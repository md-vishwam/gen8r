import sharp from "sharp";
import { z } from "zod";
import type { PhotoNotes } from "@/core/shapes";
import { SEERS } from "../ai/models";
import { askJson } from "../ai/openrouter";
import type { PhotoCheck, Timed } from "../port";

// The art director's first look at a photo: what is in it, where words can
// sit, and whether it can be used at all. A failed look never blocks an upload.

// Big enough to judge focus and layout, small enough to send quickly.
const SEEN_SIDE = 768;
const MIN_PHOTO_SIDE = 600;

const PROBLEMS = {
  blurry: "Too blurry to use",
  dark: "Too dark to show detail",
  mostly_text: "Mostly text, not a photo",
  not_a_photo: "Not a photo of your work",
} as const;

// Long notes are cut at a word, never thrown away.
const text = (max: number) =>
  z
    .string()
    .trim()
    .transform((value) => (value.length > max ? value.slice(0, max).replace(/\s+\S*$/, "") : value));
const seenSchema = z.object({
  description: text(300).catch(""),
  subject: text(80).catch(""),
  textRoom: z.enum(["top", "bottom", "both", "none"]).catch("both"),
  mood: text(60).catch(""),
  tags: z
    .array(z.unknown())
    .catch([])
    .transform((items) => items.flatMap((item) => text(30).safeParse(item).data || []).slice(0, 6)),
  people: z.boolean().catch(false),
  problem: z.enum(["none", "blurry", "dark", "mostly_text", "not_a_photo"]).catch("none"),
});

const SYSTEM = "You are the art director at a small social media studio in Australia. You look at photos a small business wants to post and note what a designer and copywriter need. Answer with one JSON object and nothing else.";

const ASK = `Look at this photo. Return exactly this JSON:
{
  "description": "one plain sentence of at most 30 words: what is in the photo",
  "subject": "the main thing, in 2 to 6 words",
  "textRoom": "top" | "bottom" | "both" | "none",
  "mood": "2 to 4 words",
  "tags": ["up to 6 short tags: things, colours, occasion"],
  "people": true | false,
  "problem": "none" | "blurry" | "dark" | "mostly_text" | "not_a_photo"
}
Rules:
- "textRoom" is where a headline could sit over the photo without covering the main subject, a face, or words already printed in the photo (signs, banners, menus): the top third, the bottom third, both, or none. Calm areas such as plain walls, ceilings, floors or sky count as room; a sign full of lettering never does.
- "problem" is for photos that truly cannot be used: blurry means out of focus overall; dark means too dark to see; mostly_text means a screenshot, document or flat graphic made of words (a photo of a sign or backdrop in a real place is fine); not_a_photo means a logo, a blank or an illustration. A busy, colourful or imperfect real photo is "none".
- Describe only what you can see. Never guess names, places or prices.`;

export async function seeForReal(input: { width: number; height: number; bytes: Buffer }): Promise<Timed<PhotoCheck>> {
  if (Math.min(input.width, input.height) < MIN_PHOTO_SIDE) return { value: { verdict: "rejected", rejectReason: "Too small to look sharp", notes: null }, takesSeconds: 0 };
  try {
    const small = await sharp(input.bytes).resize(SEEN_SIDE, SEEN_SIDE, { fit: "inside" }).jpeg({ quality: 80 }).toBuffer();
    const image = `data:image/jpeg;base64,${small.toString("base64")}`;
    const { value, usage } = await askJson(SEERS, { task: "check_photo", system: SYSTEM, user: ASK, images: [image], maxTokens: 1500, temperature: 0.1, effort: "low" }, (raw) => seenSchema.parse(raw));
    console.log(`[director] saw a photo: ${usage.model}, US$${usage.costUsd ?? "?"}`);
    const { problem, ...seen } = value;
    const notes: PhotoNotes = seen;
    if (problem !== "none") return { value: { verdict: "rejected", rejectReason: PROBLEMS[problem], notes }, takesSeconds: 0 };
    return { value: { verdict: "usable", rejectReason: null, notes }, takesSeconds: 0 };
  } catch (error) {
    console.error("[director] could not look at a photo; keeping it without notes", error);
    return { value: { verdict: "usable", rejectReason: null, notes: null }, takesSeconds: 0 };
  }
}
