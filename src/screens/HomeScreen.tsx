"use client";

import Link from "next/link";
import { useState } from "react";
import { api } from "@/client/api";
import { paths } from "@/client/paths";
import { useLoaded } from "@/client/useLoaded";
import { words } from "@/copy/words";
import type { Brand, Piece } from "@/core/contracts";
import type { PieceKind } from "@/core/vocabulary";
import { AskLink, Button, Choices, Notice, Row, Screen, Spinner, Stack, Surface, Text } from "@/ui";
import { newestFirst, PieceSection, stageOf } from "./HomeLists";
import { useIds, useJumpToPost, WhenLoaded } from "./shared";

// The mock makes a second lot of posts for a paying brand so home has
// something waiting. The real engine decides when to make more.
const NEXT_RUN = 2;

async function loadHome(brandId: string): Promise<{ brand: Brand; pieces: Piece[] }> {
  const brand = await api.brand(brandId);
  if (brand.plan === "paid") await api.makeSet(brandId, NEXT_RUN);
  return { brand, pieces: await api.pieces(brandId) };
}

type Filter = "all" | PieceKind;
const FILTERS: Filter[] = ["all", "photo_post", "carousel", "reel"];

// Home polls while posts are being made or are on their way out.
function isSettled(loaded: { brand: Brand; pieces: Piece[] }): boolean {
  return !loaded.brand.isMaking && loaded.pieces.every((piece) => piece.isReady && piece.status !== "publishing");
}

export function HomeScreen() {
  const { brandId } = useIds();
  const state = useLoaded(() => loadHome(brandId), { pollMs: 1000, until: isSettled });
  const [filter, setFilter] = useState<Filter>("all");
  useJumpToPost(state.value !== null);
  const copy = words.home;

  return (
    <WhenLoaded state={state}>
      {({ brand, pieces }) => {
        const locked = brand.plan !== "paid";
        const ready = newestFirst(pieces.filter((piece) => stageOf(piece) === "ready"));
        const making = Boolean(brand.isMaking) || ready.some((piece) => !piece.isReady);
        const canApproveAll = ready.length > 0 && !making && filter === "all";
        const canAsk = !locked && !making;
        const shown = newestFirst(pieces.filter((piece) => filter === "all" || piece.kind === filter));
        const inStage = (stage: "ready" | "coming" | "posted") => shown.filter((piece) => stageOf(piece) === stage);
        const emptyFor = (text: string) => (filter === "all" ? text : copy.noneOfKind(copy.filters[filter]));
        const hasPosted = pieces.some((piece) => stageOf(piece) === "posted");

        async function approve(pieceId?: string) {
          state.replace({ brand, pieces: await api.approve(brandId, pieceId) });
        }

        return (
          <Screen
            home
            title={copy.title}
            lead={copy.lead}
            action={
              canAsk ? (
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
              {pieces.length > 0 && <Choices size="compact" label={copy.show} options={FILTERS.map((value) => ({ value, label: copy.filters[value] }))} value={filter} onChange={setFilter} />}
              <PieceSection
                stage="ready"
                title={copy.ready}
                empty={brand.isMaking ? "" : emptyFor(copy.nothingReady)}
                pieces={inStage("ready")}
                onApprove={approve}
                top={
                  canApproveAll && (
                    <Stack gap="sm">
                      <Button size="touch" variant="outline" onClick={() => approve()}>
                        {copy.approveAll}
                      </Button>
                      <Text role="caption" tone="muted" align="center">
                        {copy.readyNote}
                      </Text>
                    </Stack>
                  )
                }
              />
              <PieceSection stage="coming" title={copy.comingUp} empty={emptyFor(copy.nothingComing)} pieces={inStage("coming")} />
              {hasPosted && <PieceSection stage="posted" title={copy.posted} empty={emptyFor("")} pieces={inStage("posted")} />}
            </Stack>
          </Screen>
        );
      }}
    </WhenLoaded>
  );
}
