"use client";

import { useState } from "react";
import { api } from "@/client/api";
import { paths } from "@/client/paths";
import { useLoaded } from "@/client/useLoaded";
import { words } from "@/copy/words";
import type { Channel } from "@/core/vocabulary";
import { Button, Notice, Row, Screen, Spinner, Stack, Surface, Text, toast } from "@/ui";
import { useIds, WhenLoaded } from "./shared";

async function loadConnections(brandId: string) {
  const [links, platforms] = await Promise.all([api.channels(brandId), api.platforms(brandId)]);
  return { links, platforms };
}

// Every platform, with the account linked there if any. A platform that can
// be linked but not posted to yet says so, rather than looking ready.
export function ConnectionsScreen() {
  const { brandId } = useIds();
  const state = useLoaded(() => loadConnections(brandId));
  const [busy, setBusy] = useState<Channel | null>(null);
  const [failed, setFailed] = useState<Channel | null>(null);
  const copy = words.settings.linked;
  const names = words.connect.channels;

  return (
    <WhenLoaded state={state}>
      {({ links, platforms }) => {
        async function change(channel: Channel, linked: boolean) {
          setBusy(channel);
          setFailed(null);
          try {
            const next = linked ? await api.disconnect(brandId, channel) : await api.connect(brandId, channel);
            state.replace({ links: next, platforms });
            if (linked) toast(copy.disconnected(names[channel]));
          } catch {
            setFailed(channel);
          } finally {
            setBusy(null);
          }
        }

        return (
          <Screen title={copy.title} lead={copy.lead} back={{ href: paths.settings(brandId), label: words.settings.back }}>
            <Stack gap="sm">
              {failed && <Notice tone="caution">{copy.failed(names[failed])}</Notice>}
              {platforms.map(({ channel, canConnect, canPost }) => {
                const link = links.find((item) => item.channel === channel);
                const status = link ? copy.connected(link.handle) : canConnect ? copy.notConnected : copy.comingSoon;
                return (
                  <Surface key={channel}>
                    <Row className="justify-between gap-3">
                      <Stack gap="xs">
                        <Text role="label">{names[channel]}</Text>
                        <Text role="caption" tone={link ? "positive" : "muted"}>
                          {status}
                        </Text>
                        {link && !canPost && (
                          <Text role="caption" tone="muted">
                            {copy.postingLater}
                          </Text>
                        )}
                      </Stack>
                      {(link || canConnect) && (
                        <Button size="touch-inline" variant={link ? "outline" : "default"} className="shrink-0" disabled={busy !== null} onClick={() => change(channel, Boolean(link))}>
                          {busy === channel && <Spinner className={link ? undefined : "text-primary-foreground"} />}
                          {link ? copy.disconnect : copy.connect}
                        </Button>
                      )}
                    </Row>
                  </Surface>
                );
              })}
            </Stack>
          </Screen>
        );
      }}
    </WhenLoaded>
  );
}
