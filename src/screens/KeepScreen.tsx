"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/client/api";
import { paths } from "@/client/paths";
import { words } from "@/copy/words";
import { Button, Field, Screen, TextInput } from "@/ui";
import { TOTAL_STEPS, useIds } from "./shared";

export function KeepScreen() {
  const router = useRouter();
  const { brandId } = useIds();
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const copy = words.keep;

  async function save() {
    setBusy(true);
    try {
      await api.createAccount(brandId, email.trim());
      router.push(paths.connect(brandId));
    } catch {
      setError(copy.invalid);
      setBusy(false);
    }
  }

  return (
    <Screen
      eyebrow={words.common.step(6, TOTAL_STEPS)}
      progress={6 / TOTAL_STEPS}
      title={copy.title}
      lead={copy.lead}
      back={{ href: paths.set(brandId), label: words.common.backToSet }}
      next={copy.next}
      action={
        <Button size="touch" disabled={busy || !email.trim()} onClick={save}>
          {copy.action}
        </Button>
      }
    >
      <Field label={copy.email} example={copy.emailExample} error={error} htmlFor="email">
        <TextInput id="email" type="email" inputMode="email" autoCapitalize="none" value={email} onChange={(event) => setEmail(event.target.value)} />
      </Field>
    </Screen>
  );
}
