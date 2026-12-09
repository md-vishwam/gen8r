"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { api } from "@/client/api";
import { paths } from "@/client/paths";
import { useLoaded } from "@/client/useLoaded";
import { words } from "@/copy/words";
import type { Piece } from "@/core/contracts";
import { Button, Notice, PieceCard, Row, Screen, Stack, Text } from "@/ui";
import { PieceMedia, pieceStatus } from "./PieceMedia";
import { pieceAnchor, TOTAL_STEPS, useIds, useJumpToPost, WhenLoaded } from "./shared";

async function loadSet(brandId: string) {
  const [brand, pieces, steps] = await Promise.all([api.brand(brandId), api.pieces(brandId, 1), api.brandSteps(brandId)]);
  return { brand, pieces, usesStandIns: steps.some((event) => event.step === "photos_skipped") };
}

function isSettling(piece: Piece): boolean {
  return piece.videoStatus === "rendering" || piece.status === "publishing";
}

// Once a post is going out it stays as sent, so it offers no changes.
function hasGoneOut(piece: Piece): boolean {
  return piece.status === "publishing" || piece.status === "published";
}

export function SetScreen() {
  const router = useRouter();
  const { brandId } = useIds();
  const state = useLoaded(() => loadSet(brandId), { pollMs: 2000, until: (loaded) => !loaded.pieces.some(isSettling) });
  useJumpToPost(state.value !== null);
  const copy = words.set;

  return (
    <WhenLoaded state={state}>
      {({ brand, pieces, usesStandIns }) => {
        const signedIn = Boolean(brand.accountId);
        const postPath = (pieceId: string) => (signedIn ? paths.publish(brandId, pieceId) : paths.keep(brandId));
        const first = pieces[0];
        return (
          <Screen
            context={words.common.step(5, TOTAL_STEPS)}
            progress={5 / TOTAL_STEPS}
            title={copy.title}
            lead={copy.lead}
            next={signedIn ? copy.nextPost : copy.nextKeep}
            action={
              <Button size="touch" onClick={() => router.push(first ? postPath(first.id) : paths.photos(brandId))}>
                {signedIn ? copy.actionPost : copy.actionKeep}
              </Button>
            }
          >
            <Stack gap="xl">
              {usesStandIns && (
                <Notice
                  action={
                    <Button size="touch-inline" variant="outline" render={<Link href={paths.photos(brandId)} />}>
                      {copy.addPhoto}
                    </Button>
                  }
                >
                  {copy.standIn}
                </Notice>
              )}
              {pieces.map((piece) => {
                const status = pieceStatus(piece);
                return (
                  <PieceCard key={piece.id} id={pieceAnchor(piece.id)} kind={words.kinds[piece.kind]} status={status?.label} statusTone={status?.tone} media={<PieceMedia piece={piece} />} caption={piece.caption} hashtags={piece.hashtags}>
                    <Row wrap>
                      {piece.kind !== "reel" && !hasGoneOut(piece) && (
                        <Button size="touch-inline" variant="outline" render={<Link href={paths.looks(brandId, piece.id)} />}>
                          {copy.changeLook}
                        </Button>
                      )}
                      {!hasGoneOut(piece) && (
                        <Button size="touch-inline" variant="outline" render={<Link href={paths.edit(brandId, piece.id)} />}>
                          {copy.editWords}
                        </Button>
                      )}
                      <Button size="touch-inline" variant="secondary" render={<Link href={postPath(piece.id)} />}>
                        {copy.post}
                      </Button>
                    </Row>
                  </PieceCard>
                );
              })}
              <Button variant="link" size="sm" render={<Link href={paths.help(brandId)} />}>
                {words.help.link}
              </Button>
              {brand.plan === "free" && (
                <Row wrap className="justify-center">
                  <Text role="caption" tone="muted" as="span">
                    {copy.mark}
                  </Text>
                  <Button variant="link" size="sm" className="px-0" render={<Link href={paths.plan(brandId)} />}>
                    {copy.removeMark}
                  </Button>
                </Row>
              )}
            </Stack>
          </Screen>
        );
      }}
    </WhenLoaded>
  );
}
