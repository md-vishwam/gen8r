"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, ApiError } from "@/client/api";
import { paths } from "@/client/paths";
import { useLoaded } from "@/client/useLoaded";
import { words } from "@/copy/words";
import type { Brand, Photo } from "@/core/contracts";
import { letteringOf } from "@/core/lettering";
import { lookSvg } from "@/core/lookSvg";
import type { LookSpec } from "@/core/shapes";
import type { Lettering } from "@/core/vocabulary";
import { Button, Choices, ColourPick, Field, Grid, LogoPick, LookPreview, Notice, Screen, Stack, Swatches, Text, TextInput, toast } from "@/ui";
import { useIds, WhenLoaded } from "./shared";

type LetteringChoice = Lettering | "website";

async function loadKit(brandId: string) {
  const [brand, photos] = await Promise.all([api.brand(brandId), api.photos(brandId)]);
  return { brand, photo: photos.find((photo) => photo.verdict === "usable") ?? null };
}

const rgb = (hex: string) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
const nearlySame = (a: string, b: string) => rgb(a).reduce((sum, value, at) => sum + Math.abs(value - rgb(b)[at]), 0) < 48;

// The current colour, then the website's, leaving out any that look the same
// as one already shown.
function choicesFor(current: string, website: string[]): string[] {
  const shown: string[] = [current.toUpperCase()];
  for (const colour of website.map((value) => value.toUpperCase())) {
    if (shown.length < 4 && /^#[0-9A-F]{6}$/.test(colour) && !shown.some((kept) => nearlySame(kept, colour))) shown.push(colour);
  }
  return shown;
}

function ColourField({ id, label, note, value, website, onChange }: { id: string; label: string; note: string; value: string; website: string[]; onChange: (colour: string) => void }) {
  const copy = words.settings.kit;
  const [choices] = useState(() => choicesFor(value, website));
  return (
    <Stack gap="sm">
      <Stack gap="xs">
        <Text role="label">{label}</Text>
        <Text role="caption" tone="muted">
          {note}
        </Text>
      </Stack>
      <Swatches label={label} colors={choices} value={value} onChange={onChange} />
      <ColourPick id={id} label={copy.ownColour} value={value} onChange={onChange} />
    </Stack>
  );
}

function KitEditor({ brand, photo }: { brand: Brand; photo: Photo | null }) {
  const router = useRouter();
  const copy = words.settings.kit;
  const [name, setName] = useState(brand.name);
  const [site, setSite] = useState(brand.websiteUrl ?? "");
  const [siteError, setSiteError] = useState<string | null>(null);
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
    setSiteError(null);
    try {
      await api.updateBrandKit(brand.id, { name: name.trim(), websiteUrl: site.trim(), primaryColor: primary, accentColor: accent, lettering: lettering !== "website" ? lettering : site.trim() ? null : font });
      toast.success(copy.saved);
      router.push(paths.settings(brand.id));
    } catch (failure) {
      setSiteError(failure instanceof ApiError && failure.field === "websiteUrl" ? copy.siteInvalid : copy.saveFailed);
      setBusy(false);
    }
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
        <Field label={copy.site} example={copy.siteExample} error={siteError} htmlFor="site">
          <TextInput id="site" inputMode="url" maxLength={200} value={site} onChange={(event) => setSite(event.target.value)} />
        </Field>
        <ColourField id="primary" label={copy.primary} note={copy.primaryNote} value={primary} website={website} onChange={setPrimary} />
        <ColourField id="accent" label={copy.accent} note={copy.accentNote} value={accent} website={website} onChange={setAccent} />
        <Stack gap="sm">
          <Text role="label">{copy.lettering}</Text>
          <Choices label={copy.lettering} options={(site.trim() ? (["sans", "serif", "website"] as const) : (["sans", "serif"] as const)).map((value) => ({ value, label: copy.letterings[value] }))} value={lettering === "website" && !site.trim() ? font : lettering} onChange={setLettering} />
          {!site.trim() && (
            <Text role="caption" tone="muted">
              {copy.noSiteLettering}
            </Text>
          )}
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
