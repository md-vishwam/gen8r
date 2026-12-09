"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { paths } from "@/client/paths";
import { words } from "@/copy/words";
import type { Piece } from "@/core/contracts";
import { Button, PieceCard, Row, Stack, Surface, Text } from "@/ui";
import { PieceMedia, pieceStatus } from "./PieceMedia";
import { pieceAnchor } from "./shared";

export type Stage = "ready" | "coming" | "posted";

// Where a post sits on home: waiting for a yes, approved and not yet out, or
// out (or on its way).
export function stageOf(piece: Piece): Stage {
  if (piece.status === "draft") return "ready";
  if (piece.status === "approved" || piece.status === "publish_failed") return "coming";
  return "posted";
}

// The latest lot of posts leads, in the order it was made.
export function newestFirst(pieces: Piece[]): Piece[] {
  return [...pieces].sort((a, b) => b.runNumber - a.runNumber);
}

type Group = { runNumber: number; thought: string | null; pieces: Piece[] };

function bySet(pieces: Piece[]): Group[] {
  const groups: Group[] = [];
  for (const piece of pieces) {
    const last = groups.at(-1);
    if (last && last.runNumber === piece.runNumber) last.pieces.push(piece);
    else groups.push({ runNumber: piece.runNumber, thought: piece.thought, pieces: [piece] });
  }
  return groups;
}

type SectionProps = { stage: Stage; title: string; empty: string; pieces: Piece[]; top?: ReactNode; onApprove?: (pieceId: string) => void };

// One part of home, with its posts grouped under the idea, or the photos,
// each set came from.
export function PieceSection({ stage, title, empty, pieces, top, onApprove }: SectionProps) {
  const copy = words.home;
  return (
    <Stack gap="md">
      <Text role="heading" as="h2">
        {title}
      </Text>
      {top}
      {pieces.length === 0 && empty && <Text tone="muted">{empty}</Text>}
      {bySet(pieces).map((group) => (
        <Stack key={group.runNumber} gap="md">
          <Surface tone="soft">
            <Text role="caption" tone="muted">
              {group.thought ? copy.yourIdea : copy.fromPhotos}
            </Text>
            {group.thought && (
              <Text role="label" clamp={3}>
                {group.thought}
              </Text>
            )}
          </Surface>
          {group.pieces.map((piece) => (
            <HomeCard key={piece.id} piece={piece} stage={stage} onApprove={onApprove} />
          ))}
        </Stack>
      ))}
    </Stack>
  );
}

function HomeCard({ piece, stage, onApprove }: { piece: Piece; stage: Stage; onApprove?: (pieceId: string) => void }) {
  const copy = words.home;
  const confirmed = piece.deliveries.filter((delivery) => delivery.status === "confirmed").at(-1);
  const status = piece.status === "published" ? { label: copy.postedOn(confirmed?.createdAt ?? piece.updatedAt), tone: "positive" as const } : pieceStatus(piece);
  return (
    <PieceCard id={pieceAnchor(piece.id)} kind={words.kinds[piece.kind]} status={status?.label} statusTone={status?.tone} media={<PieceMedia piece={piece} />} caption={piece.caption}>
      {piece.isReady && stage !== "posted" && (
        <Row wrap>
          {piece.kind !== "reel" && (
            <Button size="touch-inline" variant="outline" render={<Link href={paths.looks(piece.brandId, piece.id, "home")} />}>
              {words.set.changeLook}
            </Button>
          )}
          <Button size="touch-inline" variant="outline" render={<Link href={paths.edit(piece.brandId, piece.id, "home")} />}>
            {words.set.editWords}
          </Button>
          {stage === "ready" && onApprove && (
            <Button size="touch-inline" variant="secondary" onClick={() => onApprove(piece.id)}>
              {copy.approve}
            </Button>
          )}
          {stage === "coming" && (
            <Button size="touch-inline" variant="secondary" render={<Link href={paths.publish(piece.brandId, piece.id, "home")} />}>
              {piece.status === "publish_failed" ? words.publish.retry : copy.postNow}
            </Button>
          )}
        </Row>
      )}
      {stage === "posted" && confirmed?.permalink && (
        <Button size="sm" variant="link" className="justify-start px-0" render={<a href={confirmed.permalink} target="_blank" rel="noopener noreferrer" />}>
          {words.publish.seeIt(words.connect.channels[confirmed.channel])}
        </Button>
      )}
    </PieceCard>
  );
}
