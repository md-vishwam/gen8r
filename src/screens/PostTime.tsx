"use client";

import { useState } from "react";
import { api, ApiError } from "@/client/api";
import { words } from "@/copy/words";
import type { Piece } from "@/core/contracts";
import { POSTING_HOUR } from "@/core/time";
import { Button, Field, Row, Stack, TextInput } from "@/ui";

const pad = (value: number) => String(value).padStart(2, "0");

// The value a datetime-local box takes: wall-clock time on this device.
function onThisDevice(at: Date): string {
  return `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}T${pad(at.getHours())}:${pad(at.getMinutes())}`;
}

function tomorrowMorning(): Date {
  const at = new Date();
  at.setDate(at.getDate() + 1);
  at.setHours(POSTING_HOUR, 0, 0, 0);
  return at;
}

type PostTimeProps = { piece: Piece; onSaved: (piece: Piece) => void; onClose: () => void };

// Moves when an approved post goes out, in the owner's own time.
export function PostTime({ piece, onSaved, onClose }: PostTimeProps) {
  const copy = words.home;
  const [value, setValue] = useState(() => onThisDevice(piece.goesOutAt ? new Date(piece.goesOutAt) : tomorrowMorning()));
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  async function save() {
    setIsSaving(true);
    try {
      onSaved(await api.setTime(piece.id, new Date(value).toISOString()));
      onClose();
    } catch (caught) {
      setError(caught instanceof ApiError && caught.code === "too_soon" ? copy.tooSoon : copy.timeFailed);
    } finally {
      setIsSaving(false);
    }
  }

  const id = `time-${piece.id}`;
  return (
    <Stack gap="sm">
      <Field label={copy.when} example={copy.whenExample} error={error} htmlFor={id}>
        <TextInput id={id} type="datetime-local" value={value} min={onThisDevice(new Date())} onChange={(event) => setValue(event.target.value)} />
      </Field>
      <Row wrap>
        <Button size="touch-inline" disabled={!value || isSaving} onClick={save}>
          {copy.saveTime}
        </Button>
        <Button size="touch-inline" variant="ghost" onClick={onClose}>
          {copy.cancel}
        </Button>
      </Row>
    </Stack>
  );
}
