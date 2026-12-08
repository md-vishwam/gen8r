import { mockEngine } from "./mock";
import { mockPublisher } from "./mock/publisher";
import type { Engine } from "./port";
import { postproxyPublisher } from "./postproxy/publisher";
import type { Publisher } from "./publisher";
import { refineForReal, understandForReal } from "./understand";

// The one place that chooses which engine and publisher the product talks to.
// Understanding is real once a model key exists; making content is still fake.
export const engine: Engine = process.env.OPENROUTER_API_KEY ? { ...mockEngine, understandBusiness: understandForReal, refineBusiness: refineForReal } : mockEngine;

// Real posting needs a key and at least one allowed account; without both,
// nothing can leave the app.
export function publisher(): Publisher {
  return process.env.POSTPROXY_API_KEY && process.env.POSTPROXY_PROFILES ? postproxyPublisher : mockPublisher;
}
