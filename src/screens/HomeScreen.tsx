"use client";

import Link from "next/link";
import { api } from "@/client/api";
import { paths } from "@/client/paths";
import { useLoaded } from "@/client/useLoaded";
import { words } from "@/copy/words";
import type { Brand, Piece } from "@/core/contracts";
import { Button, Notice, PieceCard, Screen, Stack, Text } from "@/ui";
import { FocusQuestion } from "./FocusQuestion";
import { PieceMedia, pieceStatus } from "./PieceMedia";
import { useIds, WhenLoaded } from "./shared";

// The mock makes a second lot of posts for a paying brand so home has
// something waiting. The real engine decides when to make more.
const NEXT_RUN = 2;

async function loadHome(brandId: string): Promise<{ brand: Brand; pieces: Piece[] }> {
  const brand = await api.brand(brandId);
  if (brand.plan === "paid") await api.makeSet(brandId, NEXT_RUN);
  return { brand, pieces: await api.pieces(brandId) };
}

export function HomeScreen() {
  const { brandId } = useIds();
  const state = useLoaded(() => loadHome(brandId), { pollMs: 1000, until: (loaded) => loaded.pieces.every((piece) => piece.isReady) });
  const copy = words.home;

  return (
    <WhenLoaded state={state}>
      {({ brand, pieces }) => {
        const locked = brand.plan !== "paid";
        const ready = pieces.filter((piece) => piece.status === "draft");
        const coming = pieces.filter((piece) => piece.status === "approved");
        const canApproveAll = ready.length > 0 && ready.every((piece) => piece.isReady);

        async function approve(pieceId?: string) {
          state.replace({ brand, pieces: await api.approve(brandId, pieceId) });
        }

        return (
          <Screen
            home
            title={copy.title}
            lead={copy.lead}
            next={canApproveAll ? copy.nextNote : undefined}
            action={
              canApproveAll ? (
                <Button size="touch" onClick={() => approve()}>
                  {copy.approveAll}
                </Button>
              ) : undefined
            }
          >
            <Stack gap="xl">
              {locked ? (
                <Notice
                  action={
                    <Button size="touch-inline" render={<Link href={paths.plan(brandId)} />}>
                      {copy.toPlan}
                    </Button>
                  }
                >
                  {copy.locked}
                </Notice>
              ) : (
                <FocusQuestion brand={brand} onSaved={(saved) => state.replace({ brand: saved, pieces })} />
              )}
              <PieceList title={copy.ready} empty={copy.nothingReady} pieces={ready} onApprove={approve} />
              <PieceList title={copy.comingUp} empty={copy.nothingComing} pieces={coming} />
            </Stack>
          </Screen>
        );
      }}
    </WhenLoaded>
  );
}

// One list on home. Posts waiting for a yes can be approved here; posts with
// a time only show when they go out.
function PieceList({ title, empty, pieces, onApprove }: { title: string; empty: string; pieces: Piece[]; onApprove?: (pieceId: string) => void }) {
  const copy = words.home;
  return (
    <Stack gap="md">
      <Text role="heading" as="h2">
        {title}
      </Text>
      {pieces.length === 0 && <Text tone="muted">{empty}</Text>}
      {pieces.map((piece, index) => {
        const time = copy.slots[index % copy.slots.length];
        const status = onApprove ? pieceStatus(piece) : null;
        return (
          <PieceCard key={piece.id} kind={words.kinds[piece.kind]} status={status?.label ?? time} statusTone={status?.tone} media={<PieceMedia piece={piece} />} caption={piece.caption}>
            {onApprove && piece.isReady && (
              <Button size="touch-inline" variant="secondary" onClick={() => onApprove(piece.id)}>
                {copy.approve}
              </Button>
            )}
          </PieceCard>
        );
      })}
    </Stack>
  );
}
