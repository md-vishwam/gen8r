"use client";

import Link from "next/link";
import { useState } from "react";
import { paths } from "@/client/paths";
import { words } from "@/copy/words";
import type { Piece } from "@/core/contracts";
import { Button, Row, Stack } from "@/ui";
import { PostTime } from "./PostTime";

const QUIET_LINK = "justify-start px-0 text-muted-foreground";

// A post waiting for a yes: its look and words can change, then approve it.
export function WaitingActions({ piece, onApprove, onReject }: { piece: Piece; onApprove: (pieceId: string) => void; onReject: (piece: Piece) => void }) {
  const copy = words.home;
  return (
    <Stack gap="sm">
      {piece.isReady && (
        <Row wrap>
          {piece.kind !== "reel" && (
            <Button size="touch-inline" variant="outline" render={<Link href={paths.looks(piece.brandId, piece.id, "home")} />}>
              {words.set.changeLook}
            </Button>
          )}
          <Button size="touch-inline" variant="outline" render={<Link href={paths.edit(piece.brandId, piece.id, "home")} />}>
            {words.set.editWords}
          </Button>
          <Button size="touch-inline" variant="secondary" onClick={() => onApprove(piece.id)}>
            {copy.approve}
          </Button>
        </Row>
      )}
      <Button size="sm" variant="link" className={`${QUIET_LINK} self-start`} onClick={() => onReject(piece)}>
        {copy.reject}
      </Button>
    </Stack>
  );
}

// A post the publisher cannot send, such as a reel where video is not wired,
// is downloaded and posted from the owner's phone instead.
export function isDownloadOnly(piece: Piece): boolean {
  return piece.status === "approved" && !piece.canPost;
}

type ReadyProps = { piece: Piece; onReject: (piece: Piece) => void; onChanged: (piece: Piece) => void };

// An approved post: when it goes out is what matters now, so the time and
// posting it now lead; changing it or stopping it are a step back.
export function ReadyActions({ piece, onReject, onChanged }: ReadyProps) {
  const copy = words.home;
  const [isTiming, setIsTiming] = useState(false);
  const canTime = piece.status === "approved" && piece.canPost;
  return (
    <Stack gap="sm">
      {piece.isReady && (
        <Row wrap>
          {canTime && !isTiming && (
            <Button size="touch-inline" variant="outline" onClick={() => setIsTiming(true)}>
              {piece.goesOutAt ? copy.changeTime : copy.pickTime}
            </Button>
          )}
          {isDownloadOnly(piece) && piece.videoUrl ? (
            <Button size="touch-inline" variant="secondary" render={<a href={`${piece.videoUrl}&download`} download />}>
              {copy.download}
            </Button>
          ) : (
            <Button size="touch-inline" variant="secondary" render={<Link href={paths.publish(piece.brandId, piece.id, "home")} />}>
              {piece.status === "publish_failed" ? words.publish.retry : copy.postNow}
            </Button>
          )}
        </Row>
      )}
      {isTiming && <PostTime piece={piece} onSaved={onChanged} onClose={() => setIsTiming(false)} />}
      <Row wrap>
        {piece.isReady && (
          <Button size="sm" variant="link" className={QUIET_LINK} render={<Link href={paths.edit(piece.brandId, piece.id, "home")} />}>
            {copy.edit}
          </Button>
        )}
        <Button size="sm" variant="link" className={QUIET_LINK} onClick={() => onReject(piece)}>
          {copy.dontPost}
        </Button>
      </Row>
    </Stack>
  );
}
