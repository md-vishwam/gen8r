"use client";

import { useState } from "react";
import { words } from "@/copy/words";
import type { Brand } from "@/core/contracts";
import { UNDERSTOOD_KEYS, type UnderstoodKey } from "@/core/vocabulary";
import { Button, Field, Row, Stack, Surface, Text, TextInput } from "@/ui";

type UnderstoodProps = {
  brand: Brand;
  onCorrect: (key: UnderstoodKey, value: string) => Promise<void>;
};

// Always shown, so a business we could not read still gets asked about them.
const CORE_KEYS = new Set<UnderstoodKey>(["name", "category", "offers", "customers", "place"]);

// Shows back what was understood, marks each guess as a guess, and lets every
// line be fixed in place. A fix is saved as soon as the customer taps Done.
export function Understood({ brand, onCorrect }: UnderstoodProps) {
  const [editing, setEditing] = useState<UnderstoodKey | null>(null);
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const copy = words.learn;
  const byKey = new Map(brand.understood.map((item) => [item.key, item]));
  const fromWebsite = brand.understandingSource !== "one_line";
  const shown = UNDERSTOOD_KEYS.filter((key) => CORE_KEYS.has(key) || byKey.get(key)?.value);

  function start(key: UnderstoodKey) {
    setDraft(byKey.get(key)?.value ?? "");
    setEditing(key);
  }

  async function finish(key: UnderstoodKey) {
    const value = draft.trim();
    if (value && value !== byKey.get(key)?.value) {
      setSaving(true);
      try {
        await onCorrect(key, value);
      } finally {
        setSaving(false);
      }
    }
    setEditing(null);
  }

  return (
    <Stack gap="sm">
      {shown.map((key) => {
        const item = byKey.get(key);
        const isEditing = editing === key;
        const id = `edit-${key}`;
        return (
          <Surface key={key}>
            <Stack gap="xs">
              <Row className="justify-between">
                <Text role="caption" tone="muted">
                  {copy.items[key].label}
                </Text>
                {item?.value && (
                  <Text role="caption" tone={item.basis === "assumed" ? "caution" : "positive"}>
                    {item.basis === "found" ? copy.basis.found(fromWebsite) : copy.basis[item.basis]}
                  </Text>
                )}
              </Row>
              {isEditing ? (
                <Field label={copy.items[key].label} example={copy.items[key].example} htmlFor={id}>
                  <TextInput id={id} value={draft} maxLength={300} autoFocus onChange={(event) => setDraft(event.target.value)} />
                </Field>
              ) : (
                <Text role="heading" tone={item?.value ? undefined : "muted"}>
                  {item?.value || copy.empty}
                </Text>
              )}
              <div>
                <Button variant="link" size="sm" className="px-0" disabled={saving || (editing !== null && !isEditing)} onClick={() => (isEditing ? finish(key) : start(key))}>
                  {isEditing ? copy.done : item?.value ? copy.change : copy.add}
                </Button>
              </div>
            </Stack>
          </Surface>
        );
      })}
    </Stack>
  );
}
