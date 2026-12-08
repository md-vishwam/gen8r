import { mockEngine } from "./mock";
import { mockPublisher } from "./mock/publisher";
import type { Engine } from "./port";
import { postproxyPublisher } from "./postproxy/publisher";
import type { Publisher } from "./publisher";
import { directSet, directThought } from "./director/plan";
import { seeForReal } from "./director/see";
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
};
export const engine: Engine = process.env.OPENROUTER_API_KEY ? realEngine : mockEngine;

// Real posting needs a key and at least one allowed account; without both,
// nothing can leave the app.
export function publisher(): Publisher {
  return process.env.POSTPROXY_API_KEY && process.env.POSTPROXY_PROFILES ? postproxyPublisher : mockPublisher;
}
