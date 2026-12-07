"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { api } from "@/client/api";
import { paths } from "@/client/paths";
import { useHydrated } from "@/client/useHydrated";
import { words } from "@/copy/words";
import { Button, Screen, Spinner } from "@/ui";

// The token rides after the # so it never reaches a server log. The link is
// only used when the person taps, so a mail scanner opening it spends nothing.
export function LinkScreen() {
  const router = useRouter();
  const token = useRef<string | null>(null);
  const [invalid, setInvalid] = useState(false);
  const [busy, setBusy] = useState(false);
  const ready = useHydrated();
  const copy = words.link;

  // Read once, then cleared from the address bar so it is not left in history.
  useEffect(() => {
    const found = window.location.hash.slice(1);
    if (!found) return;
    token.current = found;
    window.history.replaceState(null, "", window.location.pathname);
  }, []);

  async function confirm() {
    const found = token.current ?? (window.location.hash.slice(1) || null);
    if (!found) {
      setInvalid(true);
      return;
    }
    setBusy(true);
    try {
      const { next } = await api.confirmLink(found);
      router.replace(next);
    } catch {
      setInvalid(true);
      setBusy(false);
    }
  }

  if (invalid) {
    return (
      <Screen
        title={copy.invalidTitle}
        lead={copy.invalidLead}
        action={
          <Button size="touch" render={<Link href={paths.signIn()} />}>
            {copy.invalidAction}
          </Button>
        }
      />
    );
  }

  return (
    <Screen
      title={copy.title}
      lead={copy.lead}
      action={
        <Button size="touch" disabled={!ready || busy} onClick={confirm}>
          {busy && <Spinner className="text-primary-foreground" />}
          {copy.action}
        </Button>
      }
    />
  );
}
