"use client";

import { useState } from "react";
import { words } from "@/copy/words";
import type { Brand } from "@/core/contracts";
import { Button, Field, Row, Stack, Surface, Text, TextInput } from "@/ui";

type UnderstoodProps = {
  brand: Brand;
  offers: string | undefined;
  onOffers: (value: string) => void;
  onRename: (name: string) => void;
};

// Shows back what was understood, marks each guess as a guess, and lets the
// two facts that matter most be fixed in place.
export function Understood({ brand, offers, onOffers, onRename }: UnderstoodProps) {
  const [editing, setEditing] = useState<"name" | "offers" | null>(null);
  const [name, setName] = useState(brand.name);
  const copy = words.learn;

  function finish() {
    if (editing === "name" && name.trim() && name !== brand.name) onRename(name.trim());
    setEditing(null);
  }

  return (
    <Stack gap="sm">
      {brand.understood.map((item) => {
        const editable = item.key === "name" || item.key === "offers";
        const value = item.key === "offers" ? (offers ?? item.value) : item.value;
        const isEditing = editing === item.key;
        return (
          <Surface key={item.key}>
            <Stack gap="xs">
              <Row className="justify-between">
                <Text role="eyebrow" tone="muted">
                  {item.label}
                </Text>
                <Text role="caption" tone={item.basis === "assumed" ? "caution" : "positive"}>
                  {item.basis === "assumed" ? copy.assumed : copy.found}
                </Text>
              </Row>
              {isEditing && item.key === "name" && (
                <Field label={copy.nameLabel} example={copy.nameExample} htmlFor="edit-name">
                  <TextInput id="edit-name" value={name} onChange={(event) => setName(event.target.value)} />
                </Field>
              )}
              {isEditing && item.key === "offers" && (
                <Field label={copy.offersLabel} example={copy.offersExample} htmlFor="edit-offers">
                  <TextInput id="edit-offers" value={value} onChange={(event) => onOffers(event.target.value)} />
                </Field>
              )}
              {!isEditing && <Text role="heading">{value}</Text>}
              {editable && (
                <div>
                  <Button variant="link" size="sm" className="px-0" onClick={() => (isEditing ? finish() : setEditing(item.key as "name" | "offers"))}>
                    {isEditing ? copy.done : copy.change}
                  </Button>
                </div>
              )}
            </Stack>
          </Surface>
        );
      })}
    </Stack>
  );
}
