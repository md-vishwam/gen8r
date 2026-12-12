import { CHANNELS, type Channel } from "@/core/vocabulary";
import type { ChannelLink } from "@/core/contracts";
import { api } from "./api";

// Linking an account can send the owner to the platform to sign in. They come
// back to the same page with ?linked=<platform>, where the link is finished.

export async function startLinking(brandId: string, channel: Channel, returnTo: string): Promise<ChannelLink[] | null> {
  const started = await api.connect(brandId, channel, returnTo);
  if (!started.redirectUrl) return started.links;
  window.location.assign(started.redirectUrl);
  return null;
}

// Finishes a link the owner just came back from, once, and tidies the address.
// Answers the platform that did not come back connected, if any. A screen
// that loads twice at once shares the one finish rather than racing it.
let finishing: Promise<Channel | null> | null = null;

export function finishReturnedLink(brandId: string): Promise<Channel | null> {
  const returned = new URLSearchParams(window.location.search).get("linked");
  const channel = CHANNELS.find((known) => known === returned);
  if (!channel) return finishing ?? Promise.resolve(null);
  window.history.replaceState(null, "", window.location.pathname);
  finishing = api
    .finishConnect(brandId, channel)
    .then(
      () => null,
      () => channel,
    )
    .finally(() => {
      finishing = null;
    });
  return finishing;
}
