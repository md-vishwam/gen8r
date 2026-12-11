"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/client/api";
import { paths } from "@/client/paths";
import { useLoaded } from "@/client/useLoaded";
import { words } from "@/copy/words";
import type { Brand, Photo } from "@/core/contracts";
import { letteringOf } from "@/core/lettering";
import { lookSvg } from "@/core/lookSvg";
import type { LookSpec } from "@/core/shapes";
import type { Lettering } from "@/core/vocabulary";
import { Button, Choices, Field, Grid, LogoPick, LookPreview, Notice, Row, Screen, Stack, Swatches, Text, TextInput, toast } from "@/ui";
import { useIds, WhenLoaded } from "./shared";

type LetteringChoice = Lettering | "website";

async function loadKit(brandId: string) {
  const [brand, photos] = await Promise.all([api.brand(brandId), api.photos(brandId)]);
  return { brand, photo: photos.find((photo) => photo.verdict === "usable") ?? null };
}

// The website's colours first, then the brand's current one if it is not
// among them, so the current choice is always on screen.
function choicesFor(current: string, website: string[]): string[] {
  const colours = website.slice(0, 4).map((colour) => colour.toUpperCase());
  return colours.includes(current.toUpperCase()) ? colours : [current, ...colours];
}

function ColourField({ id, label, note, value, website, onChange }: { id: string; label: string; note: string; value: string; website: string[]; onChange: (colour: string) => void }) {
  const copy = words.settings.kit;
  return (
    <Stack gap="sm">
      <Stack gap="xs">
        <Text role="label">{label}</Text>
        <Text role="caption" tone="muted">
          {note}
        </Text>
      </Stack>
      <Row wrap>
        <Swatches label={label} colors={choicesFor(value, website)} value={value} onChange={onChange} />
        <input id={id} type="color" aria-label={copy.ownColour(label)} value={value} onChange={(event) => onChange(event.target.value.toUpperCase())} className="size-11 cursor-pointer rounded-full border border-input bg-transparent p-1" />
      </Row>
    </Stack>
  );
}

function KitEditor({ brand, photo }: { brand: Brand; photo: Photo | null }) {
  const router = useRouter();
  const copy = words.settings.kit;
  const [name, setName] = useState(brand.name);
  const [primary, setPrimary] = useState(brand.primaryColor.toUpperCase());
  const [accent, setAccent] = useState(brand.accentColor.toUpperCase());
  const [lettering, setLettering] = useState<LetteringChoice>(brand.lettering ?? "website");
  const [logoUrl, setLogoUrl] = useState(brand.logoUrl);
  const [logoFailed, setLogoFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const website = brand.profile?.colours ?? [];
  const font = letteringOf(lettering === "website" ? null : lettering, brand.profile?.fonts.headline);
  const sample = (treatment: LookSpec["treatment"], accentColor: string): LookSpec => ({ treatment, label: name.toUpperCase(), headline: copy.sample, emphasis: "next", subline: "", placement: "top", font: treatment === "editorial" ? "serif" : font, accentColor });

  async function upload(file: File) {
    setLogoFailed(false);
    try {
      setLogoUrl((await api.uploadLogo(brand.id, file)).logoUrl);
    } catch {
      setLogoFailed(true);
    }
  }

  async function save() {
    setBusy(true);
    await api.updateBrandKit(brand.id, { name: name.trim(), primaryColor: primary, accentColor: accent, lettering: lettering === "website" ? null : lettering });
    toast.success(copy.saved);
    router.push(paths.settings(brand.id));
  }

  return (
    <Screen
      title={copy.title}
      lead={copy.lead}
      back={{ href: paths.settings(brand.id), label: words.settings.back }}
      action={
        <Button size="touch" disabled={busy || !name.trim()} onClick={save}>
          {copy.save}
        </Button>
      }
    >
      <Stack gap="lg">
        {photo && (
          <Stack gap="sm">
            <Text role="label">{copy.preview}</Text>
            <Grid columns={2} gap="sm">
              <LookPreview photoUrl={photo.url} overlaySvg={lookSvg(sample("brand", primary), { withMark: false })} alt={words.looks.names.brand} />
              <LookPreview photoUrl={photo.url} overlaySvg={lookSvg(sample("editorial", accent), { withMark: false })} alt={words.looks.names.editorial} />
            </Grid>
          </Stack>
        )}
        <Field label={copy.name} example={copy.nameExample} htmlFor="name">
          <TextInput id="name" maxLength={80} value={name} onChange={(event) => setName(event.target.value)} />
        </Field>
        <ColourField id="primary" label={copy.primary} note={copy.primaryNote} value={primary} website={website} onChange={setPrimary} />
        <ColourField id="accent" label={copy.accent} note={copy.accentNote} value={accent} website={website} onChange={setAccent} />
        <Stack gap="sm">
          <Text role="label">{copy.lettering}</Text>
          <Choices label={copy.lettering} options={(["sans", "serif", "website"] as const).map((value) => ({ value, label: copy.letterings[value] }))} value={lettering} onChange={setLettering} />
        </Stack>
        <Stack gap="sm">
          <Stack gap="xs">
            <Text role="label">{copy.logo}</Text>
            <Text role="caption" tone="muted">
              {copy.logoNote}
            </Text>
          </Stack>
          <LogoPick src={logoUrl} alt={copy.logoAlt} emptyLabel={copy.noLogo} actionLabel={logoUrl ? copy.replaceLogo : copy.uploadLogo} onFile={upload} />
          {logoFailed && <Notice tone="caution">{copy.logoFailed}</Notice>}
        </Stack>
      </Stack>
    </Screen>
  );
}

export function BrandKitScreen() {
  const { brandId } = useIds();
  const state = useLoaded(() => loadKit(brandId));
  return <WhenLoaded state={state}>{(loaded) => <KitEditor {...loaded} />}</WhenLoaded>;
}
