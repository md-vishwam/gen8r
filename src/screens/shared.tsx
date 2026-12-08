"use client";

import { useParams, useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import type { ApiError } from "@/client/api";
import { paths } from "@/client/paths";
import { words } from "@/copy/words";
import { ErrorState, LoadingState } from "@/ui";

export const TOTAL_STEPS = 8;

export function useIds() {
  const params = useParams<{ brandId: string; pieceId?: string }>();
  return { brandId: params.brandId, pieceId: params.pieceId ?? "" };
}

// Changing a post is reached from the set or from home, and goes back there.
export function useReturn(brandId: string) {
  const fromHome = useSearchParams().get("from") === "home";
  return {
    from: fromHome ? ("home" as const) : undefined,
    href: fromHome ? paths.home(brandId) : paths.set(brandId),
    label: fromHome ? words.common.backToHome : words.common.backToSet,
  };
}

type WhenLoadedProps<Value> = {
  state: { value: Value | null; error: ApiError | null; reload: () => void };
  children: (value: Value) => ReactNode;
};

// Gives every screen the same loading and error states before its content.
export function WhenLoaded<Value>({ state, children }: WhenLoadedProps<Value>) {
  if (state.error && state.value === null) {
    return <ErrorState title={words.common.errorTitle} body={words.common.errorBody} retryLabel={words.common.retry} onRetry={state.reload} />;
  }
  if (state.value === null) return <LoadingState label={words.common.loading} />;
  return <>{children(state.value)}</>;
}
