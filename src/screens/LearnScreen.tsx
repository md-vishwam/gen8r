"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/client/api";
import { paths } from "@/client/paths";
import { useLoaded } from "@/client/useLoaded";
import { words } from "@/copy/words";
import type { Brand } from "@/core/contracts";
import type { UnderstoodKey } from "@/core/vocabulary";
import { Button, Choices, Notice, Screen, Stack, Text, Tick } from "@/ui";
import { TOTAL_STEPS, useIds, WhenLoaded } from "./shared";
import { Understood } from "./Understood";

type QuestionKey = keyof typeof words.learn.questions;
const QUESTION_KEYS: QuestionKey[] = ["audience", "nextAction", "voice"];

// The last tick waits for the real answer, however long the estimate said.
const WAITING_CAP = 0.7;

function readingProgress(brand: Brand): number {
  const started = new Date(brand.createdAt).getTime();
  const ends = new Date(brand.learnedAt).getTime();
  const elapsed = Math.min(1, (Date.now() - started) / Math.max(ends - started, 1));
  return brand.understoodAt ? elapsed : Math.min(elapsed, WAITING_CAP);
}

function Questions({ brand, onAnswer }: { brand: Brand; onAnswer: (key: QuestionKey, value: string) => void }) {
  return (
    <Stack gap="lg">
      {QUESTION_KEYS.map((key) => {
        const question = words.learn.questions[key];
        return (
          <Stack gap="sm" key={key}>
            <Text role="label">{question.label}</Text>
            <Choices label={question.label} options={question.options.map((option) => ({ value: option, label: option }))} value={brand[key]} onChange={(value) => onAnswer(key, value)} />
          </Stack>
        );
      })}
    </Stack>
  );
}

export function LearnScreen() {
  const router = useRouter();
  const { brandId } = useIds();
  const state = useLoaded(() => api.brand(brandId), { pollMs: 700, until: (brand) => brand.isLearned });
  const [busy, setBusy] = useState(false);
  const copy = words.learn;

  async function answerQuestion(key: QuestionKey, value: string) {
    state.replace(await api.answer(brandId, { [key]: value }));
  }

  async function correct(key: UnderstoodKey, value: string) {
    state.replace(await api.correct(brandId, { key, value }));
  }

  async function confirm() {
    setBusy(true);
    const confirmed = await api.confirm(brandId);
    router.push(confirmed.followUps.length > 0 ? paths.followUps(brandId) : paths.photos(brandId));
  }

  return (
    <WhenLoaded state={state}>
      {(brand) => {
        const progress = readingProgress(brand);
        return (
          <Screen
            context={words.common.step(2, TOTAL_STEPS)}
            progress={2 / TOTAL_STEPS}
            title={brand.isLearned ? copy.titleDone(brand.name) : copy.titleWaiting}
            lead={brand.isLearned ? copy.leadDone : copy.leadWaiting}
            next={copy.next}
            action={
              <Button size="touch" disabled={!brand.isLearned || busy} onClick={confirm}>
                {brand.isLearned ? copy.action : copy.actionWaiting}
              </Button>
            }
          >
            {brand.isLearned ? (
              <Stack gap="lg">
                {brand.understandingSource === "similar_businesses" && <Notice tone="caution">{copy.guessNotice}</Notice>}
                {brand.understandingSource === "one_line" && <Notice>{copy.sentenceNotice}</Notice>}
                <Understood brand={brand} onCorrect={correct} />
              </Stack>
            ) : (
              <ul className="flex flex-col gap-3">
                {copy.reading.map((line, index) => (
                  <Tick key={line} done={progress > (index + 1) / (copy.reading.length + 1)}>
                    {line}
                  </Tick>
                ))}
              </ul>
            )}
            <Questions brand={brand} onAnswer={answerQuestion} />
          </Screen>
        );
      }}
    </WhenLoaded>
  );
}
