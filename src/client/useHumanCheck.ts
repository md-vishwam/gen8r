"use client";

import { useCallback, useEffect, useRef } from "react";

// Cloudflare Turnstile, run when a form is sent rather than when it opens.
// Most people never see it; someone Cloudflare is unsure about gets a box to
// tick where the slot sits. Without a site key there is no check at all.

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";
const SCRIPT_URL = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
// Long enough for someone to notice the box and tick it.
const WAIT_MS = 90_000;

type Options = {
  sitekey: string;
  execution: "execute";
  appearance: "interaction-only";
  callback: (token: string) => void;
  "error-callback": () => void;
  "expired-callback": () => void;
};
type Turnstile = { render: (slot: HTMLElement, options: Options) => string; execute: (id: string) => void; reset: (id: string) => void; remove: (id: string) => void };
type Waiter = { resolve: (token: string) => void; reject: (error: Error) => void };

declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

let loading: Promise<Turnstile> | null = null;

function loadTurnstile(): Promise<Turnstile> {
  loading ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT_URL;
    script.async = true;
    script.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error("Turnstile did not load")));
    script.onerror = () => {
      loading = null;
      reject(new Error("Turnstile did not load"));
    };
    document.head.appendChild(script);
  });
  return loading;
}

export function useHumanCheck() {
  const host = useRef<HTMLDivElement | null>(null);
  const widget = useRef<string | null>(null);
  const waiter = useRef<Waiter | null>(null);

  useEffect(() => {
    if (SITE_KEY) loadTurnstile().catch(() => undefined);
  }, []);

  // The form can leave the page and come back (after "Use a different
  // email"), so the widget lives and dies with the slot it was drawn in.
  const slot = useCallback((element: HTMLDivElement | null) => {
    host.current = element;
    if (!element) return;
    return () => {
      if (widget.current) window.turnstile?.remove(widget.current);
      widget.current = null;
      host.current = null;
    };
  }, []);

  const settle = useCallback((outcome: string | Error) => {
    const pending = waiter.current;
    waiter.current = null;
    if (!pending) return;
    if (outcome instanceof Error) pending.reject(outcome);
    else pending.resolve(outcome);
  }, []);

  // A fresh token for each send: a token is good for one check only.
  const token = useCallback(async (): Promise<string | undefined> => {
    if (!SITE_KEY) return undefined;
    const turnstile = await loadTurnstile();
    if (!host.current) throw new Error("No place for the check");
    if (widget.current) turnstile.reset(widget.current);
    else {
      widget.current = turnstile.render(host.current, {
        sitekey: SITE_KEY,
        execution: "execute",
        appearance: "interaction-only",
        callback: (value) => settle(value),
        "error-callback": () => settle(new Error("The check failed")),
        "expired-callback": () => settle(new Error("The check expired")),
      });
    }
    const id = widget.current;
    return new Promise<string>((resolve, reject) => {
      const timer = window.setTimeout(() => settle(new Error("The check took too long")), WAIT_MS);
      waiter.current = {
        resolve: (value) => {
          window.clearTimeout(timer);
          resolve(value);
        },
        reject: (error) => {
          window.clearTimeout(timer);
          reject(error);
        },
      };
      turnstile.execute(id);
    });
  }, [settle]);

  return { slot, token };
}
