import { mockEngine } from "./mock";
import { mockPublisher } from "./mock/publisher";
import type { Engine } from "./port";
import { postproxyPublisher } from "./postproxy/publisher";
import type { Publisher } from "./publisher";
import { directSet, directThought } from "./director/plan";
import { seeForReal } from "./director/see";
import { makeImageForReal } from "./imagery/make";
import { pictureForReal } from "./imagery/picture";
import { findStockForReal } from "./imagery/stock";
import { readSite } from "./site/readSite";
import { refineForReal, understandForReal } from "./understand";

// The one place that chooses which engine and publisher the product talks to.
// With a model key, reading the business, looking at photos and planning sets
// are real; without one, the stand-in does all of it.
const realEngine: Engine = {
  understandBusiness: understandForReal,
  refineBusiness: refineForReal,
  checkPhoto: seeForReal,
  makeSet: directSet,
  makeFromThought: directThought,
  pictureIdea: pictureForReal,
  makeImage: makeImageForReal,
  findStock: findStockForReal,
  readLook: async (websiteUrl) => {
    const reading = await readSite(websiteUrl).catch(() => null);
    return reading ? { logoUrl: reading.logoUrl, colours: reading.colours, fonts: reading.fonts } : null;
  },
};
export const engine: Engine = process.env.OPENROUTER_API_KEY ? realEngine : mockEngine;

// Real posting needs a key, and either a list of allowed accounts or hosted
// connecting turned on; without both, nothing can leave the app.
export function publisher(): Publisher {
  const allowed = process.env.POSTPROXY_PROFILES || process.env.POSTPROXY_CONNECT === "hosted";
  return process.env.POSTPROXY_API_KEY && allowed ? postproxyPublisher : mockPublisher;
}
