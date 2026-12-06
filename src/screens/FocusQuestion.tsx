"use client";

import { useState } from "react";
import { api } from "@/client/api";
import { words } from "@/copy/words";
import type { Brand } from "@/core/contracts";
import { FOCUSES, type Focus } from "@/core/vocabulary";
import { Button, Choices, Field, Notice, Stack, Surface, Text, TextInput } from "@/ui";

// The one question that steers what gets made next. Its answer picks the
// campaign shape behind the scenes; the customer never sees a playbook.
export function FocusQuestion({ brand, onSaved }: { brand: Brand; onSaved: (brand: Brand) => void }) {
  const [focus, setFocus] = useState<Focus | null>(brand.focus);
  const [note, setNote] = useState(brand.focusNote ?? "");
  const copy = words.home;

  if (brand.focus) return <Notice tone="positive">{copy.focusSaved(copy.focuses[brand.focus])}</Notice>;

  async function save() {
    if (!focus) return;
    onSaved(await api.answerFocus(brand.id, { focus, focusNote: note.trim() || undefined }));
  }

  return (
    <Surface tone="card">
      <Stack gap="md">
        <Text role="heading">{copy.question}</Text>
        <Choices label={copy.question} options={FOCUSES.map((value) => ({ value, label: copy.focuses[value] }))} value={focus} onChange={setFocus} />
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
