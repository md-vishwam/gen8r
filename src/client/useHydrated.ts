import { useSyncExternalStore } from "react";

const never = () => () => {};

// False in the server's HTML and true once the page can respond to a tap, so
// a button is never pressable before it does anything.
export function useHydrated(): boolean {
  return useSyncExternalStore(never, () => true, () => false);
}
