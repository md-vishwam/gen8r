// Switches for the fake engine. They exist only in the mock: they let one
// person watch the path under slow, broken and rejected conditions.

export type Scenario = {
  speed: "real" | "fast" | "instant";
  website: "readable" | "chaotic" | "none";
  photos: "all_usable" | "some_rejected";
  publish: "confirmed" | "rejected";
};

const DEFAULT_SCENARIO: Scenario = {
  speed: "fast",
  website: "readable",
  photos: "all_usable",
  publish: "confirmed",
};

const held = globalThis as typeof globalThis & { gen8rScenario?: Scenario };

export function getScenario(): Scenario {
  held.gen8rScenario ??= { ...DEFAULT_SCENARIO };
  return held.gen8rScenario;
}

export function setScenario(patch: Partial<Scenario>): Scenario {
  held.gen8rScenario = { ...getScenario(), ...patch };
  return held.gen8rScenario;
}

const SPEED_DIVISOR = { real: 1, fast: 20, instant: 100000 } as const;

// Real engine seconds mapped to the seconds the mock actually makes you wait.
export function waitSeconds(realSeconds: number): number {
  return realSeconds / SPEED_DIVISOR[getScenario().speed];
}

export function readyAt(realSeconds: number): Date {
  return new Date(Date.now() + waitSeconds(realSeconds) * 1000);
}
