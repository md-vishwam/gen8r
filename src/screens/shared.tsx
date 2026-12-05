"use client";

import { useParams } from "next/navigation";
import type { ReactNode } from "react";
import type { ApiError } from "@/client/api";
import { words } from "@/copy/words";
import { ErrorState, LoadingState } from "@/ui";

export const TOTAL_STEPS = 8;

export function useIds() {
  const params = useParams<{ brandId: string; pieceId?: string }>();
  return { brandId: params.brandId, pieceId: params.pieceId ?? "" };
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
