"use client";

import { useState } from "react";
import { adminApi } from "@/client/adminApi";
import { paths } from "@/client/paths";
import { useLoaded } from "@/client/useLoaded";
import { adminWords } from "@/copy/admin";
import { words } from "@/copy/words";
import { WhenLoaded } from "@/screens/shared";
import { AdminSection, Button, DataTable, Text, toast } from "@/ui";
import { AdminShell } from "./AdminShell";

const copy = adminWords;

export function AdminDeliveries() {
  const state = useLoaded(() => adminApi.deliveries());
  const [busy, setBusy] = useState<string | null>(null);

  async function retry(deliveryId: string) {
    setBusy(deliveryId);
    try {
      state.replace(await adminApi.retry(deliveryId));
      toast.success(copy.deliveries.retried);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : words.common.errorTitle,
      );
    } finally {
      setBusy(null);
    }
  }

  return (
    <WhenLoaded state={state}>
      {(board) => (
        <AdminShell title={copy.deliveries.title} lead={copy.deliveries.lead}>
          <AdminSection title={copy.deliveries.due}>
            <DataTable
              columns={copy.deliveries.dueColumns.map((label) => ({ label }))}
              empty={copy.deliveries.dueEmpty}
              rows={board.due.map((row) => ({
                key: row.pieceId,
                href: paths.adminBrand(row.brandId),
                cells: [
                  row.brandName,
                  words.kinds[row.kind],
                  copy.when(row.goesOutAt),
                ],
              }))}
            />
          </AdminSection>
          <AdminSection title={copy.deliveries.recent}>
            <DataTable
              columns={copy.deliveries.recentColumns.map((label) => ({
                label,
              }))}
              empty={copy.deliveries.recentEmpty}
              rows={board.recent.map((row) => ({
                key: row.id,
                href: paths.adminBrand(row.brandId),
                cells: [
                  row.brandName,
                  words.kinds[row.kind],
                  words.connect.channels[row.channel],
                  <Text
                    key="status"
                    role="label"
                    as="span"
                    tone={
                      row.status === "rejected"
                        ? "danger"
                        : row.status === "confirmed"
                          ? "positive"
                          : "default"
                    }
                  >
                    {copy.deliveries.statuses[row.status] ?? row.status}
                    {row.rejectReason &&
                    copy.deliveries.reasons[row.rejectReason]
                      ? ` · ${copy.deliveries.reasons[row.rejectReason]}`
                      : ""}
                  </Text>,
                  copy.when(row.createdAt),
                  row.canRetry ? (
                    <Button
                      key="retry"
                      size="sm"
                      variant="outline"
                      disabled={busy !== null}
                      onClick={() => retry(row.id)}
                    >
                      {copy.deliveries.retry}
                    </Button>
                  ) : row.permalink ? (
                    <Button
                      key="see"
                      size="sm"
                      variant="link"
                      className="px-0"
                      render={
                        <a
                          href={row.permalink}
                          target="_blank"
                          rel="noreferrer"
                        />
                      }
                    >
                      {copy.deliveries.seeIt}
                    </Button>
                  ) : null,
                ],
              }))}
            />
          </AdminSection>
        </AdminShell>
      )}
    </WhenLoaded>
  );
}
