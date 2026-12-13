"use client";

import { adminApi } from "@/client/adminApi";
import { paths } from "@/client/paths";
import { useLoaded } from "@/client/useLoaded";
import { adminWords } from "@/copy/admin";
import { words } from "@/copy/words";
import { WhenLoaded } from "@/screens/shared";
import { DataTable, Text } from "@/ui";
import { AdminShell } from "./AdminShell";

const copy = adminWords;
const NUMBER_COLUMNS = new Set([5, 6, 8, 9]);

export function AdminBrands() {
  const state = useLoaded(() => adminApi.brands());
  return (
    <WhenLoaded state={state}>
      {(brands) => (
        <AdminShell title={copy.brands.title} lead={copy.brands.lead}>
          <DataTable
            columns={copy.brands.columns.map((label, index) => ({
              label,
              isNumber: NUMBER_COLUMNS.has(index),
            }))}
            empty={copy.brands.empty}
            rows={brands.map((brand) => ({
              key: brand.id,
              href: paths.adminBrand(brand.id),
              cells: [
                brand.name,
                brand.ownerEmail ?? (
                  <Text role="label" as="span" tone="muted">
                    {copy.brands.notKept}
                  </Text>
                ),
                copy.brand.plans[brand.plan],
                brand.lastStep
                  ? (copy.steps[brand.lastStep] ?? brand.lastStep)
                  : copy.none,
                copy.when(brand.lastActiveAt),
                String(brand.sets),
                String(brand.published),
                brand.channels
                  .map((channel) => words.connect.channels[channel])
                  .join(", ") || copy.none,
                brand.openHelp > 0 ? (
                  <Text role="label" as="span" tone="caution">
                    {String(brand.openHelp)}
                  </Text>
                ) : (
                  copy.none
                ),
                copy.usd(brand.aiCostMonthUsd),
              ],
            }))}
          />
        </AdminShell>
      )}
    </WhenLoaded>
  );
}
