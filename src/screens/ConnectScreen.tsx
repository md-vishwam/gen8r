"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/client/api";
import { finishReturnedLink, startLinking } from "@/client/linking";
import { paths } from "@/client/paths";
import { useLoaded } from "@/client/useLoaded";
import { words } from "@/copy/words";
import { needsPlacement, PLACED } from "@/core/destinations";
import type { Channel } from "@/core/vocabulary";
import { Button, Notice, Row, Screen, Spinner, Stack, Surface, Text } from "@/ui";
import { PlacementPick } from "./PlacementPick";
import { TOTAL_STEPS, useIds, WhenLoaded } from "./shared";

// The first post goes to a platform it can be posted to, so only those are
// offered here. Every platform is in Settings.
async function loadConnect(brandId: string) {
  const notReturned = await finishReturnedLink(brandId);
  const [channels, pieces, platforms] = await Promise.all([api.channels(brandId), api.pieces(brandId, 1), api.platforms(brandId)]);
  const offered = platforms.filter((platform) => platform.canPost && platform.canConnect).map((platform) => platform.channel);
  return { channels, first: pieces[0] ?? null, offered, notReturned };
}

export function ConnectScreen() {
  const router = useRouter();
  const { brandId } = useIds();
  const state = useLoaded(() => loadConnect(brandId));
  const [connecting, setConnecting] = useState<Channel | null>(null);
  const [downloaded, setDownloaded] = useState(false);
  const copy = words.connect;

  return (
    <WhenLoaded state={state}>
      {({ channels, first, offered, notReturned }) => {
        const connected = channels.some((link) => !needsPlacement(link.channel) || link.placementKey);
        const replaceLinks = (next: typeof channels) => state.replace({ channels: next, first, offered, notReturned: null });

        async function connect(channel: Channel) {
          setConnecting(channel);
          const next = await startLinking(brandId, channel, paths.connect(brandId)).catch(() => null);
          if (next) replaceLinks(next);
          setConnecting(null);
        }

        async function download() {
          if (!first?.imageUrl) return;
          await api.download(first.id);
          const link = document.createElement("a");
          link.href = first.imageUrl;
          link.download = "gen8r-post.jpg";
          link.click();
          setDownloaded(true);
        }

        function carryOn() {
          router.push(connected && first ? paths.publish(brandId, first.id) : paths.plan(brandId));
        }

        return (
          <Screen
            context={words.common.step(7, TOTAL_STEPS)}
            progress={7 / TOTAL_STEPS}
            title={copy.title}
            lead={copy.lead}
            back={{ href: paths.set(brandId), label: words.common.backToSet }}
            next={connected ? copy.next : undefined}
            action={
              <Button size="touch" variant={connected || downloaded ? "default" : "outline"} onClick={carryOn}>
                {connected || downloaded ? copy.action : copy.actionSkip}
              </Button>
            }
          >
            <Stack gap="md">
              {offered.map((channel) => {
                const link = channels.find((item) => item.channel === channel);
                const name = copy.channels[channel];
                return (
                  <Surface key={channel}>
                    <Row className="justify-between">
                      <Stack gap="xs">
                        <Text role="heading">{name}</Text>
                        {link && (
                          <Text role="caption" tone="positive">
                            {copy.connected(link.handle)}
                          </Text>
                        )}
                      </Stack>
                      {!link && (
                        <Button size="touch-inline" disabled={connecting !== null} onClick={() => connect(channel)}>
                          {connecting === channel && <Spinner className="text-primary-foreground" />}
                          {copy.connect(name)}
                        </Button>
                      )}
                    </Row>
                    {link && PLACED.includes(channel) && <PlacementPick brandId={brandId} link={link} onChosen={replaceLinks} />}
                  </Surface>
                );
              })}
              {notReturned && <Notice tone="caution">{words.settings.linked.returnFailed(copy.channels[notReturned])}</Notice>}
              <Text role="caption" tone="muted">
                {copy.privacy}
              </Text>
              {downloaded ? (
                <Notice tone="positive">{copy.downloaded}</Notice>
              ) : (
                <Button size="touch" variant="ghost" onClick={download}>
                  {copy.download}
                </Button>
              )}
            </Stack>
          </Screen>
        );
      }}
    </WhenLoaded>
  );
}
