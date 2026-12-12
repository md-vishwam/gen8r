"use client";

import { useRouter } from "next/navigation";
import { api } from "@/client/api";
import { paths } from "@/client/paths";
import { useLoaded } from "@/client/useLoaded";
import { words } from "@/copy/words";
import { Button, Grid, PickTile, PieceImage, Screen, Stack, Text } from "@/ui";
import { PieceMedia } from "./PieceMedia";
import { useIds, useReturn, WhenLoaded } from "./shared";

export function LooksScreen() {
  const router = useRouter();
  const { brandId, pieceId } = useIds();
  const back = useReturn(brandId, pieceId);
  const state = useLoaded(() => api.piece(pieceId));
  const copy = words.looks;

  async function pick(lookId: string) {
    state.replace(await api.pickLook(pieceId, lookId));
  }

  return (
    <WhenLoaded state={state}>
      {(piece) => (
        <Screen
          title={copy.title}
          lead={copy.lead}
          back={{ href: back.href, label: back.label }}
          next={copy.next}
          action={
            <Stack gap="sm">
              <Button size="touch" onClick={() => router.push(back.href)}>
                {copy.action}
              </Button>
              <Button size="touch" variant="ghost" onClick={() => router.push(paths.edit(brandId, pieceId, back.from))}>
                {copy.adjust}
              </Button>
            </Stack>
          }
        >
          <Grid columns={2} gap="md">
            {piece.looks.map((look) => {
              const picked = look.id === piece.pickedLookId;
              return (
                <PickTile key={look.id} picked={picked} label={copy.names[look.treatment]} onPick={() => pick(look.id)}>
                  <PieceImage src={look.imageUrl} alt={copy.names[look.treatment]} pendingLabel={words.making.pending} tall={piece.kind === "story"} />
                  <Stack gap="xs" className="px-1 pb-1">
                    <Text role="label">{picked ? `${copy.names[look.treatment]} · ${copy.picked}` : copy.names[look.treatment]}</Text>
                    <Text role="caption" tone="muted">
                      {copy.reasons[look.treatment]}
                    </Text>
                  </Stack>
                </PickTile>
              );
            })}
          </Grid>
          {piece.kind === "carousel" && (
            <Stack gap="sm" className="mt-8">
              <Text tone="muted">{copy.followNote}</Text>
              <PieceMedia piece={piece} />
            </Stack>
          )}
        </Screen>
      )}
    </WhenLoaded>
  );
}
