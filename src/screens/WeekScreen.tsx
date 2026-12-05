"use client";

import Link from "next/link";
import { api } from "@/client/api";
import { paths } from "@/client/paths";
import { useLoaded } from "@/client/useLoaded";
import { words } from "@/copy/words";
import type { Brand, Piece } from "@/core/contracts";
import { REVIEW_MODES, type ReviewMode } from "@/core/vocabulary";
import { Button, Choices, Notice, PieceCard, Screen, Stack, Text } from "@/ui";
import { MonthlyQuestion } from "./MonthlyQuestion";
import { PieceMedia, pieceStatus } from "./PieceMedia";
import { useIds, WhenLoaded } from "./shared";

const WEEK = 2;

async function loadWeek(brandId: string): Promise<{ brand: Brand; pieces: Piece[] }> {
  const brand = await api.brand(brandId);
  const pieces = brand.plan === "paid" ? await api.makeSet(brandId, WEEK) : [];
  return { brand, pieces };
}

export function WeekScreen() {
  const { brandId } = useIds();
  const state = useLoaded(() => loadWeek(brandId), { pollMs: 1000, until: (loaded) => loaded.pieces.every((piece) => piece.isReady) });
  const copy = words.week;

  return (
    <WhenLoaded state={state}>
      {({ brand, pieces }) => {
        const locked = brand.plan !== "paid";
        const wholeWeek = brand.reviewMode === "whole_week";
        const allApproved = pieces.length > 0 && pieces.every((piece) => piece.status !== "draft");
        const allReady = pieces.every((piece) => piece.isReady);

        async function approve(pieceId?: string) {
          state.replace({ brand, pieces: await api.approve(brandId, WEEK, pieceId) });
        }
        async function changeMode(reviewMode: ReviewMode) {
          state.replace({ brand: await api.setReviewMode(brandId, reviewMode), pieces });
        }

        return (
          <Screen
            home
            title={copy.title}
            lead={copy.lead}
            back={{ href: paths.set(brandId), label: words.common.backToSet }}
            next={locked || allApproved ? undefined : copy.nextWeek}
            action={
              !locked && wholeWeek && !allApproved ? (
                <Button size="touch" disabled={!allReady} onClick={() => approve()}>
                  {copy.approveWeek}
                </Button>
              ) : undefined
            }
          >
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
              <Stack gap="xl">
                <MonthlyQuestion brand={brand} onSaved={(saved) => state.replace({ brand: saved, pieces })} />
                <Stack gap="sm">
                  <Text role="label">{copy.mode}</Text>
                  <Choices label={copy.mode} options={REVIEW_MODES.map((mode) => ({ value: mode, label: copy.modes[mode] }))} value={brand.reviewMode} onChange={changeMode} />
                </Stack>
                {allApproved && <Notice tone="positive">{copy.allApproved}</Notice>}
                {pieces.map((piece, index) => {
                  const status = pieceStatus(piece);
                  return (
                    <PieceCard key={piece.id} kind={`${words.kinds[piece.kind]} · ${copy.slots[index % copy.slots.length]}`} status={status?.label} statusTone={status?.tone} media={<PieceMedia piece={piece} />} caption={piece.caption}>
                      {!wholeWeek && piece.status === "draft" && piece.isReady && (
                        <Button size="touch-inline" onClick={() => approve(piece.id)}>
                          {copy.approve}
                        </Button>
                      )}
                    </PieceCard>
                  );
                })}
              </Stack>
            )}
          </Screen>
        );
      }}
    </WhenLoaded>
  );
}
