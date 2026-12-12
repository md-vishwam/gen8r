"use client";

import { useState } from "react";
import { api } from "@/client/api";
import { useLoaded } from "@/client/useLoaded";
import { words } from "@/copy/words";
import type { ChannelLink } from "@/core/contracts";
import { needsPlacement } from "@/core/destinations";
import type { Channel } from "@/core/vocabulary";
import { Button, Choices, Notice, Spinner, Stack, Text } from "@/ui";

// Where on a linked account posts land: a Facebook Page, a Pinterest board, a
// Business Profile location, or for LinkedIn the owner's profile or a company
// page. A tap saves the choice.
export function PlacementPick({ brandId, link, onChosen }: { brandId: string; link: ChannelLink; onChosen: (links: ChannelLink[]) => void }) {
  const copy = words.settings.linked.places;
  const channel = link.channel as Channel;
  const [open, setOpen] = useState(!link.placementKey);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const options = useLoaded(() => (open ? api.placements(brandId, channel) : Promise.resolve([])));

  async function choose(placementKey: string) {
    setSaving(true);
    setFailed(false);
    try {
      onChosen(await api.choosePlacement(brandId, channel, placementKey));
      setOpen(false);
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  }

  if (!open) {
    return (
      <Stack gap="xs">
        <Text role="caption" tone="muted">
          {copy.postsTo(link.placementName ?? "")}
        </Text>
        <Button size="sm" variant="link" className="justify-start px-0" onClick={() => setOpen(true)}>
          {copy.change}
        </Button>
      </Stack>
    );
  }
  const places = options.value ?? [];
  return (
    <Stack gap="sm">
      <Text role="label">{copy.title[channel] ?? ""}</Text>
      {!link.placementKey && needsPlacement(channel) && <Notice tone="caution">{copy.missing}</Notice>}
      {options.value === null && !options.error && <Spinner />}
      {options.error && <Notice tone="caution">{copy.loadFailed}</Notice>}
      {options.value !== null && places.length === 0 && <Notice tone="caution">{copy.none[channel] ?? copy.loadFailed}</Notice>}
      {places.length > 0 && <Choices label={copy.title[channel] ?? ""} size="compact" options={places.map((place) => ({ value: place.key, label: place.name }))} value={link.placementKey} onChange={(key) => !saving && choose(key)} />}
      {failed && <Notice tone="caution">{copy.saveFailed}</Notice>}
    </Stack>
  );
}
