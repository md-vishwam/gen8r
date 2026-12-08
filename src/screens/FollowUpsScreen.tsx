"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/client/api";
import { paths } from "@/client/paths";
import { useLoaded } from "@/client/useLoaded";
import { words } from "@/copy/words";
import type { FollowUp } from "@/core/shapes";
import { Button, Choices, Field, Screen, Stack, Text, TextInput } from "@/ui";
import { TOTAL_STEPS, useIds, WhenLoaded } from "./shared";

// Stands for the owner's own answer among the tappable ones.
const OTHER = "__other";

function Question({ item, picked, typed, onPick, onType }: { item: FollowUp; picked: string | null; typed: string; onPick: (value: string) => void; onType: (value: string) => void }) {
  const copy = words.followUps;
  const options = [...item.options.map((option) => ({ value: option, label: option })), { value: OTHER, label: copy.other }];
  const id = `answer-${item.id}`;
  return (
    <Stack gap="sm">
      <Text role="label">{item.question}</Text>
      <Choices label={item.question} options={options} value={picked} onChange={onPick} />
      {picked === OTHER && (
        <Field label={copy.otherLabel} example={copy.otherExample} htmlFor={id}>
          <TextInput id={id} maxLength={200} autoFocus value={typed} onChange={(event) => onType(event.target.value)} />
        </Field>
      )}
    </Stack>
  );
}

// The questions the website left open, asked once. Every one can be skipped;
// whatever is given goes into the second, fuller read of the business.
export function FollowUpsScreen() {
  const router = useRouter();
  const { brandId } = useIds();
  const state = useLoaded(() => api.brand(brandId));
  const [picked, setPicked] = useState<Record<string, string>>({});
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const copy = words.followUps;
  const nothingToAsk = state.value !== null && state.value.followUps.length === 0;

  useEffect(() => {
    if (nothingToAsk) router.replace(paths.photos(brandId));
  }, [nothingToAsk, router, brandId]);

  async function send(skip: boolean) {
    const brand = state.value;
    if (!brand) return;
    setBusy(true);
    const answers = brand.followUps.map((item) => {
      const choice = picked[item.id] === OTHER ? (typed[item.id] ?? "").trim() : picked[item.id];
      return { id: item.id, answer: skip ? null : choice || null };
    });
    await api.answerFollowUps(brandId, { answers });
    router.push(paths.photos(brandId));
  }

  return (
    <WhenLoaded state={state}>
      {(brand) => (
        <Screen
          context={words.common.step(2, TOTAL_STEPS)}
          progress={2.5 / TOTAL_STEPS}
          title={copy.title(brand.understandingSource === "website")}
          lead={copy.lead}
          next={copy.next}
          action={
            <Stack gap="xs">
              <Button size="touch" disabled={busy} onClick={() => send(false)}>
                {copy.action}
              </Button>
              <Button size="touch" variant="ghost" disabled={busy} onClick={() => send(true)}>
                {copy.skip}
              </Button>
            </Stack>
          }
        >
          <Stack gap="lg">
            {brand.followUps.map((item) => (
              <Question
                key={item.id}
                item={item}
                picked={picked[item.id] ?? item.answer ?? null}
                typed={typed[item.id] ?? ""}
                onPick={(value) => setPicked((current) => ({ ...current, [item.id]: value }))}
                onType={(value) => setTyped((current) => ({ ...current, [item.id]: value }))}
              />
            ))}
          </Stack>
        </Screen>
      )}
    </WhenLoaded>
  );
}
