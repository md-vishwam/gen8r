"use client";

import { useEffect, useSyncExternalStore } from "react";
import { colourLook, isHexColour, LOOK_ROLES } from "@/core/look";

// Which look the app wears on this device. Default follows the phone through
// CSS alone; My colour paints the roles from the customer's colour.
export type LookChoice = { look: "default" | "colour"; colour: string };

const KEY = "gen8r.look";
const CHANGED = "gen8r:look";
const FALLBACK: LookChoice = { look: "default", colour: "#1f4e79" };

function subscribe(notify: () => void) {
  window.addEventListener(CHANGED, notify);
  window.addEventListener("storage", notify);
  return () => {
    window.removeEventListener(CHANGED, notify);
    window.removeEventListener("storage", notify);
  };
}

function readStored(): string | null {
  try {
    return window.localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

function parse(stored: string | null): LookChoice {
  if (!stored) return FALLBACK;
  try {
    const value = JSON.parse(stored) as Partial<LookChoice>;
    const lookOk = value.look === "default" || value.look === "colour";
    if (lookOk && typeof value.colour === "string" && isHexColour(value.colour)) return { look: value.look as LookChoice["look"], colour: value.colour };
  } catch {
    return FALLBACK;
  }
  return FALLBACK;
}

export function useLook(): [LookChoice, (next: LookChoice) => void] {
  const stored = useSyncExternalStore(subscribe, readStored, () => null);
  function change(next: LookChoice) {
    try {
      window.localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      return;
    }
    window.dispatchEvent(new Event(CHANGED));
  }
  return [parse(stored), change];
}

export function LookGate() {
  const [{ look, colour }] = useLook();
  useEffect(() => {
    const root = document.documentElement;
    const vars = look === "colour" ? colourLook(colour) : null;
    for (const role of LOOK_ROLES) {
      const name = `--${role}` as const;
      if (vars) root.style.setProperty(name, vars[name]);
      else root.style.removeProperty(name);
    }
  }, [look, colour]);
  return null;
}
