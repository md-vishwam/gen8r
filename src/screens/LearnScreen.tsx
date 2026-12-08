"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/client/api";
import { paths } from "@/client/paths";
import { useLoaded } from "@/client/useLoaded";
import { words } from "@/copy/words";
import type { Brand } from "@/core/contracts";
import type { UnderstoodKey } from "@/core/vocabulary";
import { Button, Notice, PageBeingRead, Screen, Stack, Tick } from "@/ui";
import { TOTAL_STEPS, useIds, WhenLoaded } from "./shared";
import { Understood } from "./Understood";

// The last tick waits for the real answer, however long the estimate said.
const WAITING_CAP = 0.7;

function readingProgress(brand: Brand): number {
  const started = new Date(brand.createdAt).getTime();
  const ends = new Date(brand.learnedAt).getTime();
  const elapsed = Math.min(1, (Date.now() - started) / Math.max(ends - started, 1));
  return brand.understoodAt ? elapsed : Math.min(elapsed, WAITING_CAP);
}

// The address as people say it: no scheme, no "www", no trailing slash.
function plainAddress(websiteUrl: string | null): string | null {
  return websiteUrl ? websiteUrl.replace(/^https?:\/\//i, "").replace(/^www\./i, "").replace(/\/+$/, "") : null;
}

// Nothing to tap while the business is read, so nothing moves under a finger
// when the answer lands. Questions come on the next screen.
function Reading({ brand }: { brand: Brand }) {
  const copy = words.learn;
  const address = plainAddress(brand.websiteUrl);
  const lines = copy.reading(Boolean(address));
  const progress = readingProgress(brand);
  return (
    <Stack gap="lg">
      <PageBeingRead address={address ?? brand.oneLine ?? ""} />
      <ul className="flex flex-col gap-3" aria-live="polite">
        {lines.map((line, index) => (
          <Tick key={line} done={progress > (index + 1) / (lines.length + 1)}>
            {line}
          </Tick>
        ))}
      </ul>
    </Stack>
  );
}

export function LearnScreen() {
  const router = useRouter();
  const { brandId } = useIds();
  const state = useLoaded(() => api.brand(brandId), { pollMs: 700, until: (brand) => brand.isLearned });
  const [busy, setBusy] = useState(false);
  const copy = words.learn;

  async function correct(key: UnderstoodKey, value: string) {
    state.replace(await api.correct(brandId, { key, value }));
  }

  async function confirm() {
    setBusy(true);
    await api.confirm(brandId);
    router.push(paths.followUps(brandId));
  }

  return (
    <WhenLoaded state={state}>
      {(brand) => {
        const address = plainAddress(brand.websiteUrl);
        if (!brand.isLearned) {
          return (
            <Screen context={words.common.step(2, TOTAL_STEPS)} progress={1.5 / TOTAL_STEPS} title={copy.titleWaiting(Boolean(address))} lead={copy.leadWaiting(address)}>
              <Reading brand={brand} />
            </Screen>
          );
        }
        return (
          <Screen
            context={words.common.step(2, TOTAL_STEPS)}
            progress={2 / TOTAL_STEPS}
            title={copy.titleDone(brand.name)}
            lead={copy.leadDone}
            next={copy.next}
            action={
              <Button size="touch" disabled={busy} onClick={confirm}>
                {copy.action}
              </Button>
            }
          >
            <Stack gap="lg">
              {brand.understandingSource === "similar_businesses" && <Notice tone="caution">{copy.guessNotice}</Notice>}
              {brand.understandingSource === "one_line" && <Notice>{copy.sentenceNotice}</Notice>}
              <Understood brand={brand} onCorrect={correct} />
            </Stack>
          </Screen>
        );
      }}
    </WhenLoaded>
  );
}
