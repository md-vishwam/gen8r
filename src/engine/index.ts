import { mockEngine } from "./mock";
import type { Engine } from "./port";

// The one place that chooses which engine the product talks to.
export const engine: Engine = mockEngine;
