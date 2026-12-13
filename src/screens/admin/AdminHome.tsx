"use client";

import { adminApi } from "@/client/adminApi";
import { useLoaded } from "@/client/useLoaded";
import { adminWords } from "@/copy/admin";
import { WhenLoaded } from "@/screens/shared";
import { AdminSection, BarList, Stat, StatGrid, Text } from "@/ui";
import { AdminShell } from "./AdminShell";

const copy = adminWords;

export function AdminHome() {
  const state = useLoaded(() => adminApi.overview());
  return (
    <WhenLoaded state={state}>
      {(overview) => (
        <AdminShell title={copy.home.title} lead={copy.home.lead}>
          <StatGrid>
            <Stat
              label={copy.home.brands}
              value={String(overview.brands)}
              note={copy.home.kept(overview.kept)}
            />
            <Stat label={copy.home.paid} value={String(overview.paid)} />
            <Stat label={copy.home.sets} value={String(overview.setsMade)} />
            <Stat
              label={copy.home.posted}
              value={String(overview.postsPublished)}
            />
            <Stat
              label={copy.home.failed}
              value={String(overview.failedThisWeek)}
              tone={overview.failedThisWeek > 0 ? "danger" : "default"}
            />
            <Stat
              label={copy.home.help}
              value={String(overview.openHelp)}
              tone={overview.openHelp > 0 ? "caution" : "default"}
            />
            <Stat
              label={copy.home.costWeek}
              value={copy.usd(overview.aiCostWeekUsd)}
              note={copy.home.costMonth(overview.aiCostMonthUsd)}
            />
          </StatGrid>
          <AdminSection title={copy.home.funnel}>
            <Text role="caption" tone="muted">
              {copy.home.funnelNote}
            </Text>
            <BarList
              bars={
                overview.funnel.some((row) => row.brands > 0)
                  ? overview.funnel.map((row) => ({
                      key: row.step,
                      label: copy.steps[row.step] ?? row.step,
                      value: row.brands,
                      shown: String(row.brands),
                    }))
                  : []
              }
              empty={copy.home.noSteps}
            />
          </AdminSection>
        </AdminShell>
      )}
    </WhenLoaded>
  );
}
