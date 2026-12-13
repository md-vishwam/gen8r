import { AsyncLocalStorage } from "node:async_hooks";
import { getDb } from "@/core/db";
import { newId } from "@/core/ids";
import { aiCalls } from "@/core/schema";
import { onSpend } from "@/engine/ai/meter";

// Which brand the work under way is for. A request sets it once; work the
// request leaves running afterwards carries it along.
const working = new AsyncLocalStorage<{ brandId: string }>();

export function forBrand<Value>(brandId: string, work: () => Value): Value {
  return working.run({ brandId }, work);
}

// Recorded without waiting: a lost record costs a line in a report, never a
// customer's post.
onSpend((spend) => {
  const brandId = working.getStore()?.brandId ?? null;
  void getDb()
    .then((db) => db.insert(aiCalls).values({ id: newId("aiCall"), brandId, ...spend }))
    .catch((error) => console.error("[meter] could not record a spend", error));
});
