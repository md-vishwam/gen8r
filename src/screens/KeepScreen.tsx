"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, ApiError } from "@/client/api";
import { paths } from "@/client/paths";
import { words } from "@/copy/words";
import { Button, Field, Row, Screen, Spinner, Stack, Text, TextInput } from "@/ui";
import { TOTAL_STEPS, useIds } from "./shared";

const CHECK_EVERY_MS = 3000;

export function KeepScreen() {
  const router = useRouter();
  const { brandId } = useIds();
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const copy = words.keep;

  // Once the link is tapped on this device the brand has an account, and the
  // next step opens here without the customer coming back to do anything.
  useEffect(() => {
    let stopped = false;
    async function check() {
      const brand = await api.brand(brandId).catch(() => null);
      if (!stopped && brand?.accountId) router.replace(paths.connect(brandId));
    }
    check();
    if (!sentTo) return () => void (stopped = true);
    const timer = window.setInterval(check, CHECK_EVERY_MS);
    return () => {
      stopped = true;
      window.clearInterval(timer);
    };
  }, [brandId, router, sentTo]);

  async function send() {
    setBusy(true);
    setError(null);
    try {
      const result = await api.keep(brandId, email.trim());
      setSentTo(result.sentTo);
    } catch (failure) {
      setError(failure instanceof ApiError && failure.code === "rate_limited" ? copy.limited : copy.invalid);
    } finally {
      setBusy(false);
    }
  }

  const back = { href: paths.set(brandId), label: words.common.backToSet };
  if (sentTo) {
    return (
      <Screen
        context={words.common.step(6, TOTAL_STEPS)}
        progress={6 / TOTAL_STEPS}
        title={copy.sentTitle}
        lead={copy.sentLead(sentTo)}
        back={back}
        next={copy.sentNext}
        action={
          <Button size="touch" variant="secondary" onClick={() => setSentTo(null)}>
            {copy.different}
          </Button>
        }
      >
        <Row gap="sm">
          <Spinner />
          <Text tone="muted">{copy.waiting}</Text>
        </Row>
      </Screen>
    );
  }

  return (
    <Screen
      context={words.common.step(6, TOTAL_STEPS)}
      progress={6 / TOTAL_STEPS}
      title={copy.title}
      lead={copy.lead}
      back={back}
      next={copy.next}
      action={
        <Button size="touch" disabled={busy || !email.trim()} onClick={send}>
          {busy && <Spinner className="text-primary-foreground" />}
          {copy.action}
        </Button>
      }
    >
      <Stack gap="lg">
        <Field label={copy.email} example={copy.emailExample} error={error} htmlFor="email">
          <TextInput id="email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" value={email} onChange={(event) => setEmail(event.target.value)} />
        </Field>
      </Stack>
    </Screen>
  );
}
