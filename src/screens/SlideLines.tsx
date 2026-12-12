"use client";

import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import { useState } from "react";
import { words } from "@/copy/words";
import type { Photo, Piece } from "@/core/contracts";
import { captionStripSvg, lookSvg, slideLook } from "@/core/lookSvg";
import type { LookSpec } from "@/core/shapes";
import { FRAME_LIMITS, hasFrames, lineFor } from "@/core/storyboard";
import { Button, Field, Grid, LookPreview, PhotoPick, Row, Stack, Text, TextInput } from "@/ui";

export type Frame = { photoId: string; line: string };

type SlideLinesProps = {
  piece: Piece;
  photos: Photo[];
  cover: LookSpec | null;
  frames: Frame[];
  onChange: (frames: Frame[]) => void;
};

function move(frames: Frame[], from: number, to: number): Frame[] {
  const next = [...frames];
  const [frame] = next.splice(from, 1);
  next.splice(to, 0, frame);
  return next;
}

// A carousel's other slides or a reel's photos, each shown as it will look:
// carousel slides in the cover's look, reel lines as the captions the video
// burns in. The owner can add a photo from their library, take one out, or
// move one up or down.
export function SlideLines({ piece, photos, cover, frames, onChange }: SlideLinesProps) {
  const copy = words.edit;
  const [isPicking, setIsPicking] = useState(false);
  const kind = piece.kind;
  if (!hasFrames(kind) || !piece.storyboard?.length) return null;
  const isReel = kind === "reel";
  const { least, most } = FRAME_LIMITS[kind];
  const used = new Set([...frames.map((frame) => frame.photoId), ...(isReel ? [] : [piece.photoId])]);
  const spare = photos.filter((photo) => photo.verdict === "usable" && !used.has(photo.id));

  function add(photo: Photo) {
    onChange([...frames, { photoId: photo.id, line: lineFor(photo.notes?.subject) }]);
    setIsPicking(false);
  }

  return (
    <Stack gap="lg">
      <Stack gap="xs">
        <Text role="heading">{isReel ? copy.frames : copy.slides}</Text>
        <Text tone="muted">{isReel ? copy.framesNote : copy.slidesNote}</Text>
      </Stack>
      {frames.map((frame, index) => {
        const photo = photos.find((item) => item.id === frame.photoId);
        const label = isReel ? copy.frameLine(index + 1) : copy.slideLine(index + 2);
        const overlay = !isReel && cover ? lookSvg(slideLook(cover, frame.line, photo?.notes?.textRoom), { withMark: piece.hasGen8rMark }) : captionStripSvg(frame.line, "", { withMark: piece.hasGen8rMark });
        const change = (line: string) => onChange(frames.map((item, at) => (at === index ? { ...item, line } : item)));
        return (
          <Stack gap="sm" key={`${frame.photoId}-${index}`}>
            {photo && <LookPreview photoUrl={photo.url} overlaySvg={overlay} alt={label} />}
            <Field label={label} example={copy.lineExample} error={frame.line.trim() ? null : copy.lineNeeded} htmlFor={`line-${index}`}>
              <TextInput id={`line-${index}`} maxLength={60} value={frame.line} onChange={(event) => change(event.target.value)} />
            </Field>
            <Row>
              <Button size="icon-lg" variant="outline" className="size-11" aria-label={copy.moveUp(label)} disabled={index === 0} onClick={() => onChange(move(frames, index, index - 1))}>
                <ArrowUp />
              </Button>
              <Button size="icon-lg" variant="outline" className="size-11" aria-label={copy.moveDown(label)} disabled={index === frames.length - 1} onClick={() => onChange(move(frames, index, index + 1))}>
                <ArrowDown />
              </Button>
              <Button size="icon-lg" variant="outline" className="size-11" aria-label={copy.remove(label)} disabled={frames.length <= least} onClick={() => onChange(frames.filter((_, at) => at !== index))}>
                <Trash2 />
              </Button>
            </Row>
          </Stack>
        );
      })}
      {frames.length < most && spare.length > 0 && !isPicking && (
        <Button size="touch" variant="outline" onClick={() => setIsPicking(true)}>
          {isReel ? copy.addPhoto : copy.addSlide}
        </Button>
      )}
      {isPicking && (
        <Stack gap="sm">
          <Text role="label">{copy.pickPhoto}</Text>
          <Grid columns={3} gap="sm">
            {spare.map((photo) => (
              <PhotoPick key={photo.id} src={photo.url} label={photo.fileName} picked={false} onPick={() => add(photo)} />
            ))}
          </Grid>
          <Button size="touch-inline" variant="ghost" className="self-start" onClick={() => setIsPicking(false)}>
            {words.home.cancel}
          </Button>
        </Stack>
      )}
      <Text role="caption" tone="muted">
        {isReel ? copy.framesLimit(most) : copy.slidesLimit(most)}
      </Text>
    </Stack>
  );
}
