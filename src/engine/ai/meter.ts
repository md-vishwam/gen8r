// Every paid model call is reported here, with what it was for. The server
// listens and keeps a record; the engine never knows where it goes.

export type Spend = { task: string; model: string; promptTokens: number; completionTokens: number; costUsd: number | null };

let listener: ((spend: Spend) => void) | null = null;

export function onSpend(next: (spend: Spend) => void): void {
  listener = next;
}

export function spent(spend: Spend): void {
  try {
    listener?.(spend);
  } catch (error) {
    console.error("[meter] a spend could not be recorded", error);
  }
}
