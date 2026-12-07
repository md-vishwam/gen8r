"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/client/api";
import { paths } from "@/client/paths";
import { words } from "@/copy/words";
import { Button, Field, Row, Screen, Spinner, Stack, Text, TextInput, Tick } from "@/ui";

export function StartScreen() {
  const router = useRouter();
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [oneLine, setOneLine] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const copy = words.start;

  async function begin() {
    if (!websiteUrl.trim() && !oneLine.trim()) {
      setError(copy.missing);
      return;
    }
    setBusy(true);
    try {
      const brand = await api.startRun({ websiteUrl: websiteUrl.trim() || null, oneLine: oneLine.trim() || null });
      router.push(paths.learn(brand.id));
    } catch {
      setError(words.common.errorBody);
      setBusy(false);
    }
  }

  return (
    <Screen
      title={copy.title}
      lead={copy.lead}
      next={copy.next}
      action={
        <Button size="touch" onClick={begin} disabled={busy}>
          {busy && <Spinner className="text-primary-foreground" />}
          {copy.action}
        </Button>
      }
    >
      <Stack gap="lg">
        <Field label={copy.websiteLabel} example={copy.websiteExample} error={error} htmlFor="website">
          <TextInput id="website" inputMode="url" autoCapitalize="none" value={websiteUrl} onChange={(event) => setWebsiteUrl(event.target.value)} />
        </Field>
        <Row gap="md">
          <span className="h-px flex-1 bg-border" />
          <Text role="caption" tone="muted" as="span">
            {words.common.or}
          </Text>
          <span className="h-px flex-1 bg-border" />
        </Row>
        <Field label={copy.sentenceLabel} example={copy.sentenceExample} htmlFor="sentence">
          <TextInput id="sentence" value={oneLine} onChange={(event) => setOneLine(event.target.value)} />
        </Field>
        <ul className="flex flex-col gap-2">
          {copy.promises.map((promise) => (
            <Tick key={promise} done>
              {promise}
            </Tick>
          ))}
        </ul>
        <div>
          <Button variant="link" size="sm" className="px-0" render={<Link href={paths.signIn()} />}>
            {copy.signIn}
          </Button>
        </div>
      </Stack>
    </Screen>
  );
}
