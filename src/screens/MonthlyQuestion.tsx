"use client";

import { useState } from "react";
import { api } from "@/client/api";
import { words } from "@/copy/words";
import type { Brand } from "@/core/contracts";
import { MONTHLY_FOCUSES, type MonthlyFocus } from "@/core/vocabulary";
import { Button, Choices, Field, Notice, Stack, Surface, Text, TextInput } from "@/ui";

// The one question asked each month. Its answer picks the campaign shape
// behind the scenes; the customer never sees a playbook.
export function MonthlyQuestion({ brand, onSaved }: { brand: Brand; onSaved: (brand: Brand) => void }) {
  const [focus, setFocus] = useState<MonthlyFocus | null>(brand.monthlyFocus);
  const [note, setNote] = useState(brand.monthlyFocusNote ?? "");
  const copy = words.week;

  if (brand.monthlyFocus) return <Notice tone="positive">{copy.focusSaved(copy.focuses[brand.monthlyFocus])}</Notice>;

  async function save() {
    if (!focus) return;
    onSaved(await api.answerMonthlyQuestion(brand.id, { monthlyFocus: focus, monthlyFocusNote: note.trim() || undefined }));
  }

  return (
    <Surface tone="signal">
      <Stack gap="md">
        <Text role="heading">{copy.question}</Text>
        <Choices label={copy.question} options={MONTHLY_FOCUSES.map((value) => ({ value, label: copy.focuses[value] }))} value={focus} onChange={setFocus} />
        <Field label={copy.note} example={copy.noteExample} htmlFor="focus-note">
          <TextInput id="focus-note" maxLength={200} value={note} onChange={(event) => setNote(event.target.value)} />
        </Field>
        <div>
          <Button size="touch-inline" disabled={!focus} onClick={save}>
            {copy.saveFocus}
          </Button>
        </div>
      </Stack>
    </Surface>
  );
}
