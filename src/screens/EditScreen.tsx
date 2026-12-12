"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/client/api";
import { paths } from "@/client/paths";
import { useLoaded } from "@/client/useLoaded";
import { words } from "@/copy/words";
import type { Brand, Photo, Piece } from "@/core/contracts";
import { hashtagsFrom } from "@/core/hashtags";
import { lookSvg } from "@/core/lookSvg";
import type { LookSpec } from "@/core/shapes";
import { Button, Choices, Field, LookPreview, Screen, Stack, Swatches, Text, TextArea, TextInput, toast } from "@/ui";
import { PieceMedia } from "./PieceMedia";
import { type Frame, SlideLines } from "./SlideLines";
import { useIds, useReturn, WhenLoaded } from "./shared";

const INK = "#2A2420";
const NO_EMPHASIS = "";

async function loadEditor(brandId: string, pieceId: string) {
  const [brand, piece, photos] = await Promise.all([api.brand(brandId), api.piece(pieceId), api.photos(brandId)]);
  return { brand, piece, photos, photoUrl: photos.find((photo) => photo.id === piece.photoId)?.url ?? null };
}

function emphasisOptions(headline: string) {
  const unique = Array.from(new Set(headline.split(/\s+/).map((word) => word.replace(/[^\p{L}\p{N}]/gu, "")).filter((word) => word.length > 2)));
  return [{ value: NO_EMPHASIS, label: words.edit.none }, ...unique.map((word) => ({ value: word, label: word }))];
}

function Editor({ brand, piece, photos, photoUrl }: { brand: Brand; piece: Piece; photos: Photo[]; photoUrl: string | null }) {
  const router = useRouter();
  const back = useReturn(brand.id, piece.id);
  const picked = piece.looks.find((look) => look.id === piece.pickedLookId) ?? null;
  const [spec, setSpec] = useState<LookSpec | null>(picked?.spec ?? null);
  const [caption, setCaption] = useState(piece.caption);
  const [tagsText, setTagsText] = useState(piece.hashtags.map((tag) => `#${tag}`).join(" "));
  const [frames, setFrames] = useState<Frame[]>((piece.storyboard ?? []).map(({ photoId, line }) => ({ photoId, line })));
  const [busy, setBusy] = useState(false);
  const copy = words.edit;
  const change = (patch: Partial<LookSpec>) => setSpec((current) => (current ? { ...current, ...patch } : current));

  async function save() {
    setBusy(true);
    const was = (piece.storyboard ?? []).map(({ photoId, line }) => ({ photoId, line }));
    const changedFrames = JSON.stringify(frames.map((frame) => ({ ...frame, line: frame.line.trim() }))) !== JSON.stringify(was);
    const hashtags = hashtagsFrom(tagsText);
    const changedTags = hashtags.join(" ") !== piece.hashtags.join(" ");
    await api.editPiece(piece.id, { caption, hashtags: changedTags ? hashtags : undefined, spec: spec ?? undefined, frames: changedFrames ? frames.map((frame) => ({ ...frame, line: frame.line.trim() })) : undefined });
    toast.success(copy.saved);
    router.push(back.href);
  }

  return (
    <Screen
      title={copy.title}
      lead={copy.lead}
      back={{ href: back.href, label: back.label }}
      next={copy.next}
      action={
        <Button size="touch" disabled={busy || (spec !== null && !spec.headline.trim()) || frames.some((frame) => !frame.line.trim())} onClick={save}>
          {copy.action}
        </Button>
      }
    >
      <Stack gap="lg">
        {spec && photoUrl ? <LookPreview photoUrl={photoUrl} overlaySvg={lookSvg(spec, { withMark: piece.hasGen8rMark, tall: piece.kind === "story" })} alt={words.kinds[piece.kind]} tall={piece.kind === "story"} /> : <PieceMedia piece={piece} />}
        {spec && (
          <Button size="sm" variant="link" className="justify-start self-start px-0" render={<Link href={paths.looks(brand.id, piece.id, back.from)} />}>
            {copy.otherDesigns}
          </Button>
        )}
        {spec && (
          <Stack gap="lg">
            <Field label={copy.headline} example={copy.headlineExample} htmlFor="headline">
              <TextInput id="headline" maxLength={60} value={spec.headline} onChange={(event) => change({ headline: event.target.value })} />
            </Field>
            <Stack gap="sm">
              <Text role="label">{copy.emphasis}</Text>
              <Choices label={copy.emphasis} size="compact" options={emphasisOptions(spec.headline)} value={spec.emphasis} onChange={(emphasis) => change({ emphasis })} />
            </Stack>
            <Stack gap="sm">
              <Text role="label">{copy.color}</Text>
              <Swatches label={copy.color} colors={[brand.primaryColor, brand.accentColor, INK]} value={spec.accentColor} onChange={(accentColor) => change({ accentColor })} />
            </Stack>
            <Stack gap="sm">
              <Text role="label">{copy.placement}</Text>
              <Choices label={copy.placement} options={[{ value: "top", label: copy.placements.top }, { value: "bottom", label: copy.placements.bottom }]} value={spec.placement} onChange={(placement) => change({ placement })} />
            </Stack>
            <Stack gap="sm">
              <Text role="label">{copy.font}</Text>
              <Choices label={copy.font} options={[{ value: "serif", label: copy.fonts.serif }, { value: "sans", label: copy.fonts.sans }]} value={spec.font} onChange={(font) => change({ font })} />
            </Stack>
            <Field label={copy.label} example={copy.labelExample} htmlFor="label">
              <TextInput id="label" maxLength={40} value={spec.label} onChange={(event) => change({ label: event.target.value })} />
            </Field>
            <Field label={copy.subline} example={copy.sublineExample} htmlFor="subline">
              <TextInput id="subline" maxLength={70} value={spec.subline} onChange={(event) => change({ subline: event.target.value })} />
            </Field>
          </Stack>
        )}
        <SlideLines piece={piece} photos={photos} cover={spec} frames={frames} onChange={setFrames} />
        <Field label={copy.caption} example={copy.captionExample} htmlFor="caption">
          <TextArea id="caption" maxLength={600} value={caption} onChange={(event) => setCaption(event.target.value)} />
        </Field>
        <Field label={copy.hashtags} example={copy.hashtagsExample} htmlFor="hashtags">
          <TextInput id="hashtags" value={tagsText} onChange={(event) => setTagsText(event.target.value)} />
        </Field>
      </Stack>
    </Screen>
  );
}

export function EditScreen() {
  const { brandId, pieceId } = useIds();
  const state = useLoaded(() => loadEditor(brandId, pieceId));
  return <WhenLoaded state={state}>{(loaded) => <Editor {...loaded} />}</WhenLoaded>;
}
