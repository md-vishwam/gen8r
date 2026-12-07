// Seam: the carried renderer asks this module for image bytes. The old
// platform read them from its asset store; here the caller passes them in.
export async function loadImage(source) {
  if (Buffer.isBuffer(source)) return source;
  throw new Error('loadImage: pass image bytes, not an address');
}
