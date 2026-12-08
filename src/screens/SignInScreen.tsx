"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { api, ApiError } from "@/client/api";
import { paths } from "@/client/paths";
import { useHumanCheck } from "@/client/useHumanCheck";
import { words } from "@/copy/words";
import { Button, Field, Screen, Spinner, Stack, TextInput } from "@/ui";

// The answer is the same whether or not the address has an account, so this
// form cannot be used to find out who is a customer.
export function SignInScreen() {
  const next = useSearchParams().get("next") ?? undefined;
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const copy = words.signIn;
  const { slot: checkSlot, token: humanCheck } = useHumanCheck();

  async function send() {
    setBusy(true);
    setError(null);
    try {
      const humanToken = await humanCheck().catch(() => {
        throw new ApiError("not_human", "The check did not finish");
      });
      const result = await api.signIn(email.trim(), next, humanToken);
      setSentTo(result.sentTo);
    } catch (failure) {
      const code = failure instanceof ApiError ? failure.code : null;
      if (code === "rate_limited") setError(copy.limited);
      else if (code === "not_human") setError(copy.notHuman);
      else setError(copy.invalid);
    } finally {
      setBusy(false);
    }
  }

  if (sentTo) {
    return (
      <Screen
        title={copy.sentTitle}
        lead={copy.sentLead(sentTo)}
        next={copy.sentNext}
        action={
          <Button size="touch" variant="secondary" onClick={() => setSentTo(null)}>
            {copy.different}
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
        <Button size="touch" disabled={busy || !email.trim()} onClick={send}>
          {busy && <Spinner className="text-primary-foreground" />}
          {copy.action}
        </Button>
      }
    >
      <Stack gap="lg">
        <Field label={copy.email} example={copy.emailExample} error={error} htmlFor="email">
          <TextInput id="email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" autoFocus value={email} onChange={(event) => setEmail(event.target.value)} />
        </Field>
        <div ref={checkSlot} className="empty:hidden" />
        <div>
          <Button variant="link" size="sm" className="px-0" render={<Link href={paths.start()} />}>
            {copy.newHere}
          </Button>
        </div>
      </Stack>
    </Screen>
  );
}
