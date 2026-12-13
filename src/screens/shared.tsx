"use client";

import { useParams, useSearchParams } from "next/navigation";
import { type ReactNode, useEffect } from "react";
import type { ApiError } from "@/client/api";
import { paths } from "@/client/paths";
import { words } from "@/copy/words";
import { ErrorState, LoadingState } from "@/ui";

export const TOTAL_STEPS = 8;

export function useIds() {
  const params = useParams<{ brandId: string; pieceId?: string }>();
  return { brandId: params.brandId, pieceId: params.pieceId ?? "" };
}

// Changing a post is reached from the set or from home, and goes back to the
// same post there rather than to the top of the list.
export function useReturn(brandId: string, pieceId: string) {
  const fromHome = useSearchParams().get("from") === "home";
  return {
    from: fromHome ? ("home" as const) : undefined,
    href: `${fromHome ? paths.home(brandId) : paths.set(brandId)}#${pieceAnchor(pieceId)}`,
    label: fromHome ? words.common.backToHome : words.common.backToSet,
  };
}

// A screen reached from several places goes back to the one it came from:
// Home, Settings or Connections, and otherwise the first set.
export function useCameFrom(brandId: string) {
  const from = useSearchParams().get("from");
  if (from === "home") return { from, href: paths.home(brandId), label: words.common.backToHome };
  if (from === "settings") return { from, href: paths.settings(brandId), label: words.settings.back };
  if (from === "connections") return { from, href: paths.connections(brandId), label: words.settings.linked.title };
  return { from: undefined, href: paths.set(brandId), label: words.common.backToSet };
}

export function pieceAnchor(pieceId: string): string {
  return `post-${pieceId}`;
}

// A list loads after the page, so the browser cannot jump to a post's anchor
// itself; this does it once the posts are on screen.
export function useJumpToPost(isLoaded: boolean) {
  useEffect(() => {
    if (!isLoaded || !window.location.hash) return;
    document.getElementById(window.location.hash.slice(1))?.scrollIntoView({ block: "start" });
  }, [isLoaded]);
}

type WhenLoadedProps<Value> = {
  state: { value: Value | null; error: ApiError | null; reload: () => void };
  children: (value: Value) => ReactNode;
};

// Gives every screen the same loading and error states before its content.
export function WhenLoaded<Value>({ state, children }: WhenLoadedProps<Value>) {
  if (state.error?.code === "not_found" && state.value === null) return <ErrorState title={words.common.missingTitle} body={words.common.missingBody} />;
  if (state.error && state.value === null) {
    return <ErrorState title={words.common.errorTitle} body={words.common.errorBody} retryLabel={words.common.retry} onRetry={state.reload} />;
  }
  if (state.value === null) return <LoadingState label={words.common.loading} />;
  return <>{children(state.value)}</>;
}
