import { readdirSync } from "node:fs";
import { join } from "node:path";
import { Resvg } from "@resvg/resvg-js";
import sharp from "sharp";
import type { LookSpec } from "@/core/shapes";
import { CANVAS, REEL_CANVAS, captionStripSvg, endCardSvg, lookSvg, reelCaptionSvg } from "@/core/lookSvg";

// Real rendering, not faked: the same resvg and sharp pair the current
// platform uses, with bundled fonts only. System font scanning stays off
// because it once made a render take minutes on a small box.

const FONT_DIR = join(process.cwd(), "assets", "fonts");

function fontFiles(): string[] {
  return readdirSync(FONT_DIR)
    .filter((file) => file.endsWith(".ttf"))
    .map((file) => join(FONT_DIR, file));
}

function rasterise(svg: string, width: number = CANVAS.width): Buffer {
  const resvg = new Resvg(svg, {
    font: { fontFiles: fontFiles(), loadSystemFonts: false, defaultFontFamily: "DM Sans" },
    fitTo: { mode: "width", value: width },
  });
  return Buffer.from(resvg.render().asPng());
}

async function onPhoto(photo: Buffer, overlaySvg: string, canvas: { width: number; height: number } = CANVAS): Promise<Buffer> {
  return sharp(photo)
    .rotate()
    .resize(canvas.width, canvas.height, { fit: "cover", position: canvas === CANVAS ? "centre" : "attention" })
    .composite([{ input: rasterise(overlaySvg) }])
    .jpeg({ quality: 86 })
    .toBuffer();
}

export function renderLook(photo: Buffer, spec: LookSpec, withMark: boolean, tall = false): Promise<Buffer> {
  return onPhoto(photo, lookSvg(spec, { withMark, tall }), tall ? REEL_CANVAS : CANVAS);
}

export function renderCaptioned(photo: Buffer, line: string, chip: string, withMark: boolean): Promise<Buffer> {
  return onPhoto(photo, captionStripSvg(line, chip, { withMark }));
}

export function renderEndCard(name: string, line: string, ground: string): Promise<Buffer> {
  return sharp(rasterise(endCardSvg(name, line, ground))).jpeg({ quality: 86 }).toBuffer();
}

// A reel's photos go to the video worker upright, cropped to 9:16 around what
// matters in them, and a tenth larger than the frame for its slow zooms.
const REEL_PHOTO_SCALE = 1.1;

export function renderReelPhoto(photo: Buffer): Promise<Buffer> {
  return sharp(photo)
    .rotate()
    .resize(Math.round(REEL_CANVAS.width * REEL_PHOTO_SCALE), Math.round(REEL_CANVAS.height * REEL_PHOTO_SCALE), { fit: "cover", position: "attention" })
    .jpeg({ quality: 88 })
    .toBuffer();
}

export function renderReelCaption(line: string): Buffer {
  return rasterise(reelCaptionSvg(line), REEL_CANVAS.width);
}

export function renderReelEndCard(name: string, line: string, ground: string, withMark: boolean): Buffer {
  return rasterise(endCardSvg(name, line, ground, REEL_CANVAS, withMark), REEL_CANVAS.width);
}
