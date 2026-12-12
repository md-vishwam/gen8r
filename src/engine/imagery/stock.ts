import type { FoundImage } from "../port";

// Searches free stock libraries, Pexels first and then Pixabay. Each needs its
// own key; a library without one is skipped. Both allow commercial use and ask
// for a credit, which is kept with the photo.

const WAIT_MS = 30_000;
// Pixabay refuses fewer than three results a page.
const PIXABAY_LEAST = 3;

type Hit = { url: string; credit: string };
type PexelsAnswer = { photos?: { photographer?: string; src?: { large2x?: string; large?: string } }[] };
type PixabayAnswer = { hits?: { user?: string; largeImageURL?: string }[] };

async function getJson<Value>(url: string, headers: Record<string, string> = {}): Promise<Value> {
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(WAIT_MS) });
  if (!response.ok) throw new Error(`${new URL(url).host} answered ${response.status}`);
  return (await response.json()) as Value;
}

async function fromPexels(query: string, count: number): Promise<Hit[]> {
  const key = process.env.PEXELS_API_KEY;
  if (!key) return [];
  const params = new URLSearchParams({ query, per_page: String(count), orientation: "portrait" });
  const body = await getJson<PexelsAnswer>(`https://api.pexels.com/v1/search?${params}`, { Authorization: key });
  return (body.photos ?? []).flatMap((photo) => {
    const url = photo.src?.large2x ?? photo.src?.large;
    return url ? [{ url, credit: `Photo by ${photo.photographer ?? "a photographer"} on Pexels` }] : [];
  });
}

async function fromPixabay(query: string, count: number): Promise<Hit[]> {
  const key = process.env.PIXABAY_API_KEY;
  if (!key) return [];
  const params = new URLSearchParams({ key, q: query, image_type: "photo", orientation: "vertical", safesearch: "true", per_page: String(Math.max(count, PIXABAY_LEAST)) });
  const body = await getJson<PixabayAnswer>(`https://pixabay.com/api/?${params}`);
  return (body.hits ?? []).slice(0, count).flatMap((hit) => (hit.largeImageURL ? [{ url: hit.largeImageURL, credit: `Image by ${hit.user ?? "a photographer"} on Pixabay` }] : []));
}

async function download(hit: Hit): Promise<FoundImage | null> {
  const response = await fetch(hit.url, { signal: AbortSignal.timeout(WAIT_MS) }).catch(() => null);
  if (!response?.ok) return null;
  return { bytes: Buffer.from(await response.arrayBuffer()), credit: hit.credit };
}

export async function findStockForReal(input: { query: string; count: number }): Promise<FoundImage[]> {
  if (!process.env.PEXELS_API_KEY && !process.env.PIXABAY_API_KEY) {
    console.warn("[stock] no PEXELS_API_KEY or PIXABAY_API_KEY, so no stock photos can be found");
    return [];
  }
  for (const search of [fromPexels, fromPixabay]) {
    try {
      const hits = await search(input.query, input.count);
      const found = (await Promise.all(hits.map(download))).filter((image): image is FoundImage => image !== null);
      if (found.length > 0) return found;
    } catch (error) {
      console.warn(`[stock] trying the next library after ${(error as Error).message.slice(0, 200)}`);
    }
  }
  return [];
}
