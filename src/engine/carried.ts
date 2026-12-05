import { renderPostOverlay } from "@gen8r/engines/overlay";

// The current platform's overlay renderer, copied unchanged and reached only
// through its typed entry. Proof that a carried engine runs inside this app.
export async function renderCarriedOverlay(photo: Buffer, headline: string, subline: string): Promise<Buffer> {
  const { pngBuffer } = await renderPostOverlay({ heroSource: photo, headline, subline, position: "top" });
  return pngBuffer;
}
