"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { api } from "@/client/api";
import { emailWords } from "@/copy/email";
import { Button, Screen, Spinner, Text } from "@/ui";

// Asks before stopping, because mail scanners open every link in an email.
export function StopEmailsScreen() {
  const query = useSearchParams();
  const [isDone, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const copy = emailWords.stopPage;

  async function stop() {
    setBusy(true);
    setFailed(false);
    try {
      await api.stopEmails(query.get("b") ?? "", query.get("k") ?? "");
      setDone(true);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  if (isDone) return <Screen title={copy.doneTitle} lead={copy.doneLead} />;
  return (
    <Screen
      title={copy.title}
      lead={copy.lead}
      action={
        <Button size="touch" disabled={busy} onClick={stop}>
          {busy && <Spinner className="text-primary-foreground" />}
          {copy.action}
        </Button>
      }
    >
      {failed && (
        <Text role="caption" tone="danger">
          {copy.failed}
        </Text>
      )}
    </Screen>
  );
}
