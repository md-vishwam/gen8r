"use client";

import { words } from "@/copy/words";
import type { Photo, Piece } from "@/core/contracts";
import { captionStripSvg, lookSvg, slideLook } from "@/core/lookSvg";
import type { LookSpec } from "@/core/shapes";
import { Field, LookPreview, Stack, Text, TextInput } from "@/ui";

type SlideLinesProps = {
  piece: Piece;
  photos: Photo[];
  cover: LookSpec | null;
  lines: string[];
  onChange: (lines: string[]) => void;
};

// The lines on a carousel's other slides or in a reel, each shown on its own
// photo as it will look: carousel slides in the cover's look, reel lines as
// the captions the video burns in.
export function SlideLines({ piece, photos, cover, lines, onChange }: SlideLinesProps) {
  const copy = words.edit;
  const frames = piece.storyboard ?? [];
  if (frames.length === 0) return null;
  const isReel = piece.kind === "reel";
  return (
    <Stack gap="lg">
      <Stack gap="xs">
        <Text role="heading">{isReel ? copy.frames : copy.slides}</Text>
        <Text tone="muted">{isReel ? copy.framesNote : copy.slidesNote}</Text>
      </Stack>
      {frames.map((frame, index) => {
        const photo = photos.find((item) => item.id === frame.photoId);
        const line = lines[index] ?? frame.line;
        const label = isReel ? copy.frameLine(index + 1) : copy.slideLine(index + 2);
        const overlay = !isReel && cover ? lookSvg(slideLook(cover, line, photo?.notes?.textRoom), { withMark: piece.hasGen8rMark }) : captionStripSvg(line, "", { withMark: piece.hasGen8rMark });
        return (
          <Stack gap="sm" key={`${frame.photoId}-${index}`}>
            {photo && <LookPreview photoUrl={photo.url} overlaySvg={overlay} alt={label} />}
            <Field label={label} example={copy.lineExample} htmlFor={`line-${index}`}>
              <TextInput id={`line-${index}`} maxLength={60} value={line} onChange={(event) => onChange(lines.map((value, at) => (at === index ? event.target.value : value)))} />
            </Field>
          </Stack>
        );
      })}
    </Stack>
  );
}
