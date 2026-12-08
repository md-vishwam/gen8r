"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { api } from "@/client/api";
import { paths } from "@/client/paths";
import { useLoaded } from "@/client/useLoaded";
import { words } from "@/copy/words";
import type { Brand } from "@/core/contracts";
import { Button, Choices, Field, Row, Screen, Stack, Text, TextInput } from "@/ui";
import { TOTAL_STEPS, useIds, WhenLoaded } from "./shared";

// Stands for the owner's own answer among the tappable ones.
const OTHER = "__other";
// Long enough to see the tick land before the next question comes in.
const ADVANCE_MS = 280;
const QUICK_KEYS = ["audience", "nextAction", "voice"] as const;
type QuickKey = (typeof QUICK_KEYS)[number];

type Question = { id: string; quick: QuickKey | null; label: string; options: readonly string[] };

function questionsFor(brand: Brand): Question[] {
  const quick = QUICK_KEYS.map((key) => ({ id: key, quick: key, ...words.learn.questions[key] }));
  const open = brand.followUps.map((item) => ({ id: item.id, quick: null, label: item.question, options: item.options }));
  return [...quick, ...open];
}

// One question per screen, so nothing scrolls on a small phone and a tap moves
// straight on. The three standard ones come pre-picked from the first read;
// the rest are what the website left open. All of them can be skipped.
export function FollowUpsScreen() {
  const router = useRouter();
  const { brandId } = useIds();
  const state = useLoaded(() => api.brand(brandId));
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const advancing = useRef<ReturnType<typeof setTimeout> | null>(null);
  const copy = words.followUps;

  async function finish(brand: Brand) {
    setBusy(true);
    const given = brand.followUps.map((item) => {
      const answer = answers[item.id] === OTHER ? (typed[item.id] ?? "").trim() : answers[item.id];
      return { id: item.id, answer: answer || null };
    });
    await api.answerFollowUps(brandId, { answers: given });
    router.push(paths.photos(brandId));
  }

  function move(brand: Brand, to: number) {
    if (advancing.current) clearTimeout(advancing.current);
    if (to >= questionsFor(brand).length) void finish(brand);
    else setIndex(Math.max(0, to));
  }

  async function pick(brand: Brand, question: Question, value: string, isLast: boolean) {
    setAnswers((current) => ({ ...current, [question.id]: value }));
    if (value !== OTHER && !isLast) advancing.current = setTimeout(() => move(brand, index + 1), ADVANCE_MS);
    if (question.quick && value !== OTHER) state.replace(await api.answer(brandId, { [question.quick]: value }));
  }

  return (
    <WhenLoaded state={state}>
      {(brand) => {
        const questions = questionsFor(brand);
        const question = questions[Math.min(index, questions.length - 1)];
        const isLast = index >= questions.length - 1;
        const chosen = answers[question.id] ?? (question.quick ? brand[question.quick] : null);
        const options = [...question.options.map((option) => ({ value: option, label: option })), ...(question.quick ? [] : [{ value: OTHER, label: copy.other }])];
        const prePicked = question.quick !== null && Boolean(brand[question.quick]) && !answers[question.id];
        const lead = prePicked ? copy.picked : !question.quick && brand.understandingSource === "website" ? copy.open : undefined;
        const inputId = `answer-${question.id}`;
        return (
          <Screen
            context={words.common.step(2, TOTAL_STEPS)}
            progress={(2 + (index + 1) / questions.length) / TOTAL_STEPS}
            title={question.label}
            lead={lead}
            next={isLast ? copy.after : undefined}
            action={
              <Row>
                <Button size="touch" variant="ghost" className="w-auto shrink-0" disabled={busy} onClick={() => move(brand, index + 1)}>
                  {copy.skip}
                </Button>
                <Button size="touch" className="min-w-0 flex-1" disabled={busy || !chosen} onClick={() => move(brand, index + 1)}>
                  {isLast ? copy.finish : copy.next}
                </Button>
              </Row>
            }
          >
            <Stack gap="lg" key={question.id}>
              <Row className="justify-between">
                <Text role="caption" tone="muted">
                  {copy.count(index + 1, questions.length)}
                </Text>
                {index > 0 && (
                  <Button variant="link" size="sm" className="px-0" disabled={busy} onClick={() => move(brand, index - 1)}>
                    {copy.back}
                  </Button>
                )}
              </Row>
              <Choices label={question.label} options={options} value={chosen} onChange={(value) => pick(brand, question, value, isLast)} />
              {chosen === OTHER && (
                <Field label={copy.otherLabel} example={copy.otherExample} htmlFor={inputId}>
                  <TextInput id={inputId} maxLength={200} autoFocus value={typed[question.id] ?? ""} onChange={(event) => setTyped((current) => ({ ...current, [question.id]: event.target.value }))} />
                </Field>
              )}
            </Stack>
          </Screen>
        );
      }}
    </WhenLoaded>
  );
}
