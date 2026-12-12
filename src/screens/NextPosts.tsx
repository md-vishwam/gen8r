"use client";

import { useState } from "react";
import { api } from "@/client/api";
import { useLoaded } from "@/client/useLoaded";
import { words } from "@/copy/words";
import { CADENCES, FOCUSES, type Cadence, type Focus } from "@/core/vocabulary";
import type { Loop } from "@/core/contracts";
import { Button, Choices, Field, Row, Stack, Surface, Text, TextInput, toast, ToggleRow } from "@/ui";

function LoopEditor({ brandId, loop, onSaved, onCancel }: { brandId: string; loop: Loop; onSaved: () => void; onCancel: () => void }) {
  const copy = words.home;
  const [cadence, setCadence] = useState<Cadence>(loop.cadence);
  const [focus, setFocus] = useState<Focus>(loop.focus ?? "stay_visible");
  const [note, setNote] = useState(loop.focusNote ?? "");
  const [day, setDay] = useState(loop.focusDay ?? "");
  const [emails, setEmails] = useState(loop.hasReadyEmails);
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    try {
      await api.answerFocus(brandId, { focus, focusNote: note.trim() || undefined, focusDay: focus === "event" && day ? day : null, cadence, hasReadyEmails: emails });
      toast(copy.loopSaved);
      onSaved();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Stack gap="md">
      <Text role="label">{copy.question}</Text>
      <Choices label={copy.question} size="compact" options={FOCUSES.map((value) => ({ value, label: copy.focuses[value] }))} value={focus} onChange={setFocus} />
      <Field label={copy.note} example={copy.noteExample} htmlFor="loop-note">
        <TextInput id="loop-note" maxLength={200} value={note} onChange={(event) => setNote(event.target.value)} />
      </Field>
      {focus === "event" && (
        <Field label={copy.focusDay} example={copy.focusDayExample} htmlFor="loop-day">
          <TextInput id="loop-day" type="date" value={day} onChange={(event) => setDay(event.target.value)} />
        </Field>
      )}
      <Text role="label">{copy.howOften}</Text>
      <Choices label={copy.howOften} size="compact" options={CADENCES.map((value) => ({ value, label: copy.cadences[value] }))} value={cadence} onChange={setCadence} />
      <ToggleRow title={copy.readyEmails} note={copy.readyEmailsNote} checked={emails} onChange={setEmails} />
      <Row wrap>
        <Button size="touch-inline" disabled={busy} onClick={save}>
          {copy.saveLoop}
        </Button>
        <Button size="touch-inline" variant="outline" disabled={busy} onClick={onCancel}>
          {copy.cancel}
        </Button>
      </Row>
    </Stack>
  );
}

// The routine after the first set, on Home: how often new posts arrive, when
// the next set comes, and what it is about. The question is only ever asked
// here, when the owner taps to change it.
export function NextPosts({ brandId }: { brandId: string }) {
  const copy = words.home;
  const state = useLoaded(async () => ({ loop: await api.loop(brandId), readAt: Date.now() }));
  const [editing, setEditing] = useState(false);
  if (!state.value) return null;
  const { loop, readAt } = state.value;

  const when = loop.isWaiting ? copy.waitingFirst : loop.nextSetAt && Date.parse(loop.nextSetAt) > readAt ? copy.nextOn(loop.nextSetAt) : copy.nextSoon;
  const about = loop.focus && loop.focus !== "stay_visible" ? copy.about(copy.focuses[loop.focus], loop.focusNote) : loop.focusNote ? copy.about(copy.focuses.stay_visible, loop.focusNote) : copy.aboutDefault;

  return (
    <Surface tone={editing ? "card" : "soft"}>
      {editing ? (
        <LoopEditor
          brandId={brandId}
          loop={loop}
          onCancel={() => setEditing(false)}
          onSaved={() => {
            setEditing(false);
            state.reload();
          }}
        />
      ) : (
        <Stack gap="xs">
          <Row className="justify-between gap-3">
            <Text role="label">{copy.nextPosts}</Text>
            <Button size="sm" variant="link" className="px-0" onClick={() => setEditing(true)}>
              {copy.change}
            </Button>
          </Row>
          <Text role="caption">{copy.arrive(copy.cadences[loop.cadence])}</Text>
          <Text role="caption">{about}</Text>
          <Text role="caption" tone="muted">
            {when}
          </Text>
          {!loop.hasReadyEmails && (
            <Text role="caption" tone="muted">
              {copy.noEmails}
            </Text>
          )}
        </Stack>
      )}
    </Surface>
  );
}
