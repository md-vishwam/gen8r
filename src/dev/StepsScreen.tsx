"use client";

import { api } from "@/client/api";
import { paths } from "@/client/paths";
import { useLoaded } from "@/client/useLoaded";
import { WhenLoaded } from "@/screens/shared";
import { Screen, Stack, Text } from "@/ui";

// The drop-off report in its simplest form: how many brands reached each step.
export function StepsScreen() {
  const state = useLoaded(() => api.funnel());
  return (
    <WhenLoaded state={state}>
      {(funnel) => {
        const most = Math.max(1, ...funnel.map((row) => row.brands));
        return (
          <Screen title="Step log" lead="Brands that reached each step, in path order. Every screen writes to this." back={{ href: paths.start(), label: "Start" }}>
            <Stack gap="sm">
              {funnel.map((row) => (
                <div key={row.step} className="flex items-center gap-3">
                  <Text role="caption" as="span" className="w-36 shrink-0 font-mono">
                    {row.step}
                  </Text>
                  <div className="h-3 flex-1 overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-signal" style={{ width: `${(row.brands / most) * 100}%` }} />
                  </div>
                  <Text role="label" as="span" className="w-6 text-right tabular-nums">
                    {row.brands}
                  </Text>
                </div>
              ))}
            </Stack>
          </Screen>
        );
      }}
    </WhenLoaded>
  );
}
