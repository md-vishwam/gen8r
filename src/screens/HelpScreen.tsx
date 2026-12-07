"use client";

import { useState } from "react";
import { api } from "@/client/api";
import { paths } from "@/client/paths";
import { words } from "@/copy/words";
import { Button, Choices, Field, Notice, Screen, Stack, Text, TextArea } from "@/ui";
import { useIds } from "./shared";

export function HelpScreen() {
  const { brandId } = useIds();
  const [note, setNote] = useState("");
  const [call, setCall] = useState<"yes" | "no">("no");
  const [sent, setSent] = useState(false);
  const copy = words.help;

  async function send() {
    await api.askForHelp(brandId, { note, isCallRequested: call === "yes" });
    setSent(true);
  }

  return (
    <Screen
      title={copy.title}
      lead={copy.lead}
      back={{ href: paths.set(brandId), label: words.common.backToSet }}
      next={copy.next}
      action={
        <Button size="touch" disabled={sent || !note.trim()} onClick={send}>
          {copy.action}
        </Button>
      }
    >
      <Stack gap="lg">
        {sent && <Notice tone="positive">{copy.sent}</Notice>}
        <Field label={copy.note} example={copy.noteExample} htmlFor="help-note">
          <TextArea id="help-note" maxLength={500} value={note} onChange={(event) => setNote(event.target.value)} />
        </Field>
        <Stack gap="sm">
          <Text role="label">{copy.call}</Text>
          <Choices label={copy.call} options={[{ value: "yes", label: copy.calls.yes }, { value: "no", label: copy.calls.no }]} value={call} onChange={setCall} />
        </Stack>
      </Stack>
    </Screen>
  );
}
