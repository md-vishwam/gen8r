"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { paths } from "@/client/paths";
import { words } from "@/copy/words";
import type { Piece } from "@/core/contracts";
import { Button, PieceCard, Row, Stack, Surface, Text } from "@/ui";
import { PieceMedia, pieceStatus } from "./PieceMedia";
import { PostTime } from "./PostTime";
import { pieceAnchor } from "./shared";

export type Stage = "ready" | "coming" | "posted";

// Where a post sits on home: waiting for a yes, approved and not yet out, or
// out (or on its way). A post the owner turned down is not on home.
export function stageOf(piece: Piece): Stage | null {
  if (piece.status === "rejected") return null;
  if (piece.status === "draft") return "ready";
  if (piece.status === "approved" || piece.status === "publish_failed") return "coming";
  return "posted";
}

const goesOut = (piece: Piece) => (piece.goesOutAt ? Date.parse(piece.goesOutAt) : Number.POSITIVE_INFINITY);

// The latest lot of posts leads. Within a lot, the next to go out comes first.
export function newestFirst(pieces: Piece[]): Piece[] {
  return [...pieces].sort((a, b) => b.runNumber - a.runNumber || goesOut(a) - goesOut(b));
}

// What a post's card says about it on home.
function statusOf(piece: Piece, confirmedAt: string | undefined): ReturnType<typeof pieceStatus> {
  const copy = words.home;
  if (piece.status === "published") return { label: copy.postedOn(confirmedAt ?? piece.updatedAt), tone: "positive" };
  if (piece.status === "approved" && piece.goesOutAt) return { label: Date.parse(piece.goesOutAt) <= Date.now() ? copy.dueNow : copy.goesOut(piece.goesOutAt), tone: "positive" };
  return pieceStatus(piece);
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

type Actions = { onApprove: (pieceId: string) => void; onReject: (piece: Piece) => void; onChanged: (piece: Piece) => void };
type SectionProps = Actions & { stage: Stage; empty: string; pieces: Piece[]; top?: ReactNode };

// One stage of home, with its posts grouped under the idea, or the photos,
// each set came from.
export function PieceSection({ stage, empty, pieces, top, ...actions }: SectionProps) {
  const copy = words.home;
  return (
    <Stack gap="md">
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
            <HomeCard key={piece.id} piece={piece} stage={stage} {...actions} />
          ))}
        </Stack>
      ))}
    </Stack>
  );
}

function HomeCard({ piece, stage, onApprove, onReject, onChanged }: Actions & { piece: Piece; stage: Stage }) {
  const copy = words.home;
  const confirmed = piece.deliveries.filter((delivery) => delivery.status === "confirmed").at(-1);
  const status = statusOf(piece, confirmed?.createdAt);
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
          {stage === "ready" && (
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
      {piece.status === "approved" && piece.isReady && <PostTime piece={piece} onSaved={onChanged} />}
      {stage !== "posted" && (
        <Button size="sm" variant="link" className="justify-start self-start px-0 text-muted-foreground" onClick={() => onReject(piece)}>
          {copy.reject}
        </Button>
      )}
      {stage === "posted" && confirmed?.permalink && (
        <Button size="sm" variant="link" className="justify-start px-0" render={<a href={confirmed.permalink} target="_blank" rel="noopener noreferrer" />}>
          {words.publish.seeIt(words.connect.channels[confirmed.channel])}
        </Button>
      )}
    </PieceCard>
  );
}
