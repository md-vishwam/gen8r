"use client";

import { useState } from "react";
import { adminApi } from "@/client/adminApi";
import { paths } from "@/client/paths";
import { useLoaded } from "@/client/useLoaded";
import { adminWords } from "@/copy/admin";
import { words } from "@/copy/words";
import { WhenLoaded } from "@/screens/shared";
import { Button, DataTable, Text, toast } from "@/ui";
import { AdminShell } from "./AdminShell";

const copy = adminWords;

export function AdminHelp() {
  const state = useLoaded(() => adminApi.help());
  const [busy, setBusy] = useState<string | null>(null);

  async function done(helpRequestId: string) {
    setBusy(helpRequestId);
    try {
      state.replace(await adminApi.helpDone(helpRequestId));
    } catch {
      toast.error(words.common.errorTitle);
    } finally {
      setBusy(null);
    }
  }

  return (
    <WhenLoaded state={state}>
      {(requests) => (
        <AdminShell title={copy.help.title} lead={copy.help.lead}>
          <DataTable
            columns={copy.help.columns.map((label) => ({ label }))}
            empty={copy.help.empty}
            rows={requests.map((request) => ({
              key: request.id,
              href: paths.adminBrand(request.brandId),
              isQuiet: Boolean(request.answeredAt),
              cells: [
                request.brandName,
                request.ownerEmail ?? copy.brands.notKept,
                <Text
                  key="note"
                  role="label"
                  as="span"
                  className="block max-w-md whitespace-normal"
                >
                  {request.note}
                </Text>,
                request.isCallRequested ? copy.help.call : copy.none,
                copy.when(request.createdAt),
                request.answeredAt ? (
                  copy.help.doneOn(request.answeredAt)
                ) : (
                  <Button
                    key="done"
                    size="sm"
                    variant="outline"
                    disabled={busy !== null}
                    onClick={() => done(request.id)}
                  >
                    {copy.help.done}
                  </Button>
                ),
              ],
            }))}
          />
        </AdminShell>
      )}
    </WhenLoaded>
  );
}
