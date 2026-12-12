"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/client/api";
import { paths } from "@/client/paths";
import { useLoaded } from "@/client/useLoaded";
import { words } from "@/copy/words";
import type { ImageSettings, Photo } from "@/core/contracts";
import { IMAGE_PACKAGES, IMAGE_STYLES, type ImagePackage, type ImageStyle } from "@/core/vocabulary";
import { Button, Choices, Grid, Notice, PhotoPick, Screen, Stack, Text, ToggleRow, toast } from "@/ui";
import { useIds, WhenLoaded } from "./shared";

async function loadPictures(brandId: string) {
  const [settings, photos] = await Promise.all([api.imageSettings(brandId), api.photos(brandId)]);
  return { settings, ownPhotos: photos.filter((photo) => photo.source === "own" && photo.verdict === "usable") };
}

function AnchorPick({ photos, value, onChange }: { photos: Photo[]; value: string | null; onChange: (photoId: string | null) => void }) {
  const copy = words.settings.images;
  return (
    <Stack gap="sm">
      <Stack gap="xs">
        <Text role="label">{copy.anchor}</Text>
        <Text role="caption" tone="muted">
          {photos.length > 0 ? copy.anchorNote : copy.noAnchorPhotos}
        </Text>
      </Stack>
      {photos.length > 0 && (
        <Grid columns={4}>
          {photos.map((photo) => (
            <PhotoPick key={photo.id} src={photo.url} label={photo.fileName} picked={photo.id === value} onPick={() => onChange(photo.id === value ? null : photo.id)} />
          ))}
        </Grid>
      )}
    </Stack>
  );
}

function PicturesEditor({ brandId, settings, ownPhotos }: { brandId: string; settings: ImageSettings; ownPhotos: Photo[] }) {
  const router = useRouter();
  const copy = words.settings.images;
  const [packages, setPackages] = useState<ImagePackage[]>(settings.packages);
  const [style, setStyle] = useState<ImageStyle>(settings.style);
  const [anchor, setAnchor] = useState<string | null>(settings.anchorPhotoId);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const aiOn = packages.includes("ai");

  function turn(item: ImagePackage, on: boolean) {
    setPackages((current) => IMAGE_PACKAGES.filter((known) => (known === item ? on : current.includes(known))));
  }

  async function save() {
    setBusy(true);
    setFailed(false);
    try {
      await api.updateImageSettings(brandId, { packages, style, anchorPhotoId: anchor });
      toast.success(copy.saved);
      router.push(paths.settings(brandId));
    } catch {
      setFailed(true);
      setBusy(false);
    }
  }

  return (
    <Screen
      title={copy.title}
      lead={copy.lead}
      back={{ href: paths.settings(brandId), label: words.settings.back }}
      action={
        <Button size="touch" disabled={busy || packages.length === 0} onClick={save}>
          {copy.save}
        </Button>
      }
    >
      <Stack gap="lg">
        <Stack gap="sm">
          {IMAGE_PACKAGES.map((item) => (
            <ToggleRow
              key={item}
              title={copy.packages[item].title}
              note={item === "ai" && settings.aiLimit > 0 ? `${copy.packages.ai.note} ${copy.aiUsed(settings.aiUsed, settings.aiLimit)}` : copy.packages[item].note}
              checked={packages.includes(item)}
              onChange={(on) => turn(item, on)}
            />
          ))}
        </Stack>
        {packages.length === 0 && <Notice tone="caution">{copy.noneOn}</Notice>}
        {aiOn && (
          <Stack gap="sm">
            <Text role="label">{copy.style}</Text>
            <Choices label={copy.style} options={IMAGE_STYLES.map((value) => ({ value, label: copy.styles[value] }))} value={style} onChange={setStyle} />
          </Stack>
        )}
        {aiOn && <AnchorPick photos={ownPhotos} value={anchor} onChange={setAnchor} />}
        {failed && <Notice tone="caution">{copy.saveFailed}</Notice>}
      </Stack>
    </Screen>
  );
}

// Where pictures come from: the owner's photos, AI images and stock photos,
// each a package they turn on, used in that order.
export function PicturesScreen() {
  const { brandId } = useIds();
  const state = useLoaded(() => loadPictures(brandId));
  return <WhenLoaded state={state}>{(loaded) => <PicturesEditor brandId={brandId} {...loaded} />}</WhenLoaded>;
}
