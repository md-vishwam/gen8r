import { readdirSync } from "node:fs";
import { join } from "node:path";
import { Resvg } from "@resvg/resvg-js";
import sharp from "sharp";
import type { LookSpec } from "@/core/shapes";
import { CANVAS, captionStripSvg, endCardSvg, lookSvg } from "@/core/lookSvg";

// Real rendering, not faked: the same resvg and sharp pair the current
// platform uses, with bundled fonts only. System font scanning stays off
// because it once made a render take minutes on a small box.

const FONT_DIR = join(process.cwd(), "assets", "fonts");

function fontFiles(): string[] {
  return readdirSync(FONT_DIR)
    .filter((file) => file.endsWith(".ttf"))
    .map((file) => join(FONT_DIR, file));
}

function rasterise(svg: string): Buffer {
  const resvg = new Resvg(svg, {
    font: { fontFiles: fontFiles(), loadSystemFonts: false, defaultFontFamily: "DM Sans" },
    fitTo: { mode: "width", value: CANVAS.width },
  });
  return Buffer.from(resvg.render().asPng());
}

async function onPhoto(photo: Buffer, overlaySvg: string): Promise<Buffer> {
  return sharp(photo)
    .rotate()
    .resize(CANVAS.width, CANVAS.height, { fit: "cover", position: "centre" })
    .composite([{ input: rasterise(overlaySvg) }])
    .jpeg({ quality: 86 })
    .toBuffer();
}

export function renderLook(photo: Buffer, spec: LookSpec, withMark: boolean): Promise<Buffer> {
  return onPhoto(photo, lookSvg(spec, { withMark }));
}

export function renderCaptioned(photo: Buffer, line: string, chip: string, withMark: boolean): Promise<Buffer> {
  return onPhoto(photo, captionStripSvg(line, chip, { withMark }));
}

export function renderEndCard(name: string, line: string, ground: string): Promise<Buffer> {
  return sharp(rasterise(endCardSvg(name, line, ground))).jpeg({ quality: 86 }).toBuffer();
}
