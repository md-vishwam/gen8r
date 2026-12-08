"use client";

import Link from "next/link";
import { api } from "@/client/api";
import { paths } from "@/client/paths";
import { useLoaded } from "@/client/useLoaded";
import { words } from "@/copy/words";
import type { Brand, Piece } from "@/core/contracts";
import { AskLink, Button, Notice, PieceCard, Row, Screen, Spinner, Stack, Surface, Text } from "@/ui";
import { PieceMedia, pieceStatus } from "./PieceMedia";
import { pieceAnchor, useIds, useJumpToPost, WhenLoaded } from "./shared";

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
  const state = useLoaded(() => loadHome(brandId), { pollMs: 1000, until: (loaded) => !loaded.brand.isMaking && loaded.pieces.every((piece) => piece.isReady) });
  useJumpToPost(state.value !== null);
  const copy = words.home;

  return (
    <WhenLoaded state={state}>
      {({ brand, pieces }) => {
        const locked = brand.plan !== "paid";
        const ready = newestFirst(pieces.filter((piece) => piece.status === "draft"));
        const coming = newestFirst(pieces.filter((piece) => piece.status === "approved"));
        const making = Boolean(brand.isMaking) || ready.some((piece) => !piece.isReady);
        const canApproveAll = ready.length > 0 && !making;
        const canAsk = !locked && !making;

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
              ) : canAsk ? (
                <Button size="touch" render={<Link href={paths.idea(brandId)} />}>
                  {copy.newIdea}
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
                <AskLink href={paths.idea(brandId)}>{copy.ask}</AskLink>
              )}
              {brand.isMaking && (
                <Surface tone="soft">
                  <Row>
                    <Spinner />
                    <Text role="label">{copy.makingLot}</Text>
                  </Row>
                </Surface>
              )}
              <PieceList title={copy.ready} empty={brand.isMaking ? "" : copy.nothingReady} pieces={ready} onApprove={approve} />
              <PieceList title={copy.comingUp} empty={copy.nothingComing} pieces={coming} />
            </Stack>
          </Screen>
        );
      }}
    </WhenLoaded>
  );
}

// The latest lot of posts leads, in the order it was made.
function newestFirst(pieces: Piece[]): Piece[] {
  return [...pieces].sort((a, b) => b.runNumber - a.runNumber);
}

// One list on home. Every post can still be changed until it goes out; posts
// waiting for a yes can also be approved here.
function PieceList({ title, empty, pieces, onApprove }: { title: string; empty: string; pieces: Piece[]; onApprove?: (pieceId: string) => void }) {
  const copy = words.home;
  return (
    <Stack gap="md">
      <Text role="heading" as="h2">
        {title}
      </Text>
      {pieces.length === 0 && empty && <Text tone="muted">{empty}</Text>}
      {pieces.map((piece, index) => {
        const time = copy.slots[index % copy.slots.length];
        const status = onApprove ? pieceStatus(piece) : null;
        const opensIdea = piece.thought !== null && pieces[index - 1]?.runNumber !== piece.runNumber;
        return (
          <Stack key={piece.id} gap="md">
            {opensIdea && (
              <Surface tone="soft">
                <Text role="caption" tone="muted">
                  {copy.yourIdea}
                </Text>
                <Text role="label" clamp={3}>
                  {piece.thought}
                </Text>
              </Surface>
            )}
            <PieceCard id={pieceAnchor(piece.id)} kind={words.kinds[piece.kind]} status={status?.label ?? time} statusTone={status?.tone} media={<PieceMedia piece={piece} />} caption={piece.caption}>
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
                  {onApprove && (
                    <Button size="touch-inline" variant="secondary" onClick={() => onApprove(piece.id)}>
                      {copy.approve}
                    </Button>
                  )}
                </Row>
              )}
            </PieceCard>
          </Stack>
        );
      })}
    </Stack>
  );
}
