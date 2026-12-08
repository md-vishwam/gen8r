"use client";

import { useRouter } from "next/navigation";
import { api } from "@/client/api";
import { paths } from "@/client/paths";
import { useLoaded } from "@/client/useLoaded";
import { words } from "@/copy/words";
import { Button, PieceCard, PieceImage, Screen, Stack } from "@/ui";
import { PieceMedia, secondsUntil } from "./PieceMedia";
import { TOTAL_STEPS, useIds, WhenLoaded } from "./shared";

// What a first set holds, shown while the art director is still planning it.
const PLANNED_KINDS = ["photo_post", "carousel", "reel"] as const;

export function MakingScreen() {
  const router = useRouter();
  const { brandId } = useIds();
  const state = useLoaded(() => api.makeSet(brandId, 1), { pollMs: 800, until: (pieces) => pieces.length > 0 && pieces.every((piece) => piece.isReady) });
  const copy = words.making;

  return (
    <WhenLoaded state={state}>
      {(pieces) => {
        const allReady = pieces.length > 0 && pieces.every((piece) => piece.isReady);
        const firstWaiting = pieces.findIndex((piece) => !piece.isReady);
        return (
          <Screen
            context={words.common.step(4, TOTAL_STEPS)}
            progress={4 / TOTAL_STEPS}
            title={copy.title}
            lead={copy.lead}
            next={copy.next}
            action={
              <Button size="touch" disabled={!allReady} onClick={() => router.push(paths.set(brandId))}>
                {allReady ? copy.action : copy.actionWaiting}
              </Button>
            }
          >
            <Stack gap="xl">
              {pieces.length === 0 &&
                PLANNED_KINDS.map((kind) => (
                  <PieceCard key={kind} kind={words.kinds[kind]} status={copy.planning} statusTone="signal" media={<PieceImage src={null} alt={words.kinds[kind]} pendingLabel={copy.planning} />} />
                ))}
              {pieces.map((piece, index) => {
                const status = !piece.isReady
                  ? index === firstWaiting
                    ? copy.pending
                    : copy.waiting
                  : piece.videoStatus === "rendering"
                    ? copy.reelLater(secondsUntil(piece.videoReadyAt))
                    : copy.ready;
                return <PieceCard key={piece.id} kind={words.kinds[piece.kind]} status={status} statusTone={piece.isReady ? "positive" : "signal"} media={<PieceMedia piece={piece} />} />;
              })}
            </Stack>
          </Screen>
        );
      }}
    </WhenLoaded>
  );
}
