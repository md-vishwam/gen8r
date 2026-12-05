"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError } from "./api";

type Options<Value> = { pollMs?: number; until?: (value: Value) => boolean };

type Loaded<Value> = {
  value: Value | null;
  error: ApiError | null;
  reload: () => void;
  replace: (value: Value) => void;
};

// Loads a value for a screen and, when asked, keeps re-reading it until a
// condition holds. Every screen gets loading, error and retry from here.
export function useLoaded<Value>(load: () => Promise<Value>, options: Options<Value> = {}): Loaded<Value> {
  const [value, setValue] = useState<Value | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [attempt, setAttempt] = useState(0);
  const loadRef = useRef(load);
  const optionsRef = useRef(options);

  useEffect(() => {
    loadRef.current = load;
    optionsRef.current = options;
  });

  useEffect(() => {
    let live = true;
    let timer: ReturnType<typeof setTimeout> | undefined;

    async function read() {
      try {
        const next = await loadRef.current();
        if (!live) return;
        setValue(next);
        setError(null);
        const { pollMs, until } = optionsRef.current;
        if (pollMs && !(until?.(next) ?? false)) timer = setTimeout(read, pollMs);
      } catch (caught) {
        if (!live) return;
        setError(caught instanceof ApiError ? caught : new ApiError("internal", "Request failed"));
      }
    }

    read();
    return () => {
      live = false;
      if (timer) clearTimeout(timer);
    };
  }, [attempt]);

  const reload = useCallback(() => setAttempt((count) => count + 1), []);
  return { value, error, reload, replace: setValue };
}
