// Seam: the carried renderer's save path is not used. Saving belongs to the
// app's storage module, so these refuse instead of writing.
export async function put() {
  throw new Error('assetStore.put is not wired in the carried package');
}
export function absoluteUrl(key) {
  return `/${key}`;
}
