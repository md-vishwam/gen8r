"use client";

import { adminApi } from "@/client/adminApi";
import { useLoaded } from "@/client/useLoaded";
import type { AdminCosts as Costs } from "@/core/admin";
import { adminWords } from "@/copy/admin";
import { WhenLoaded } from "@/screens/shared";
import { AdminSection, BarList, DataTable, Stat, StatGrid } from "@/ui";
import { AdminShell } from "./AdminShell";

const copy = adminWords;

function Lines({
  lines,
  name,
}: {
  lines: Costs["byTask"];
  name: (key: string, label: string) => string;
}) {
  return (
    <DataTable
      columns={copy.costs.columns.map((label, index) => ({
        label,
        isNumber: index > 0,
      }))}
      empty={copy.costs.empty}
      rows={lines.map((line) => ({
        key: line.key || "none",
        cells: [
          name(line.key, line.label),
          String(line.calls),
          line.tokens.toLocaleString("en-AU"),
          copy.usd(line.costUsd),
        ],
      }))}
    />
  );
}

export function AdminCosts() {
  const state = useLoaded(() => adminApi.costs());
  return (
    <WhenLoaded state={state}>
      {(costs) => (
        <AdminShell title={copy.costs.title} lead={copy.costs.lead}>
          <StatGrid>
            <Stat
              label={copy.costs.month}
              value={copy.usd(costs.monthUsd)}
              note={copy.costs.calls(
                costs.byTask.reduce((total, line) => total + line.calls, 0),
              )}
            />
          </StatGrid>
          <AdminSection title={copy.costs.byDay}>
            <BarList
              bars={costs.byDay.map((day) => ({
                key: day.day,
                label: copy.day(day.day),
                value: day.costUsd,
                shown: copy.usd(day.costUsd),
              }))}
              empty={copy.costs.empty}
            />
          </AdminSection>
          <AdminSection title={copy.costs.byBrand}>
            <Lines
              lines={costs.byBrand}
              name={(key, label) => (key ? label : copy.costs.noBrand)}
            />
          </AdminSection>
          <AdminSection title={copy.costs.byTask}>
            <Lines
              lines={costs.byTask}
              name={(key) => copy.costs.tasks[key] ?? key}
            />
          </AdminSection>
          <AdminSection title={copy.costs.byModel}>
            <Lines lines={costs.byModel} name={(key) => key} />
          </AdminSection>
        </AdminShell>
      )}
    </WhenLoaded>
  );
}
