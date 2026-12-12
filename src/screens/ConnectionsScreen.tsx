"use client";

import { useState } from "react";
import { api } from "@/client/api";
import { finishReturnedLink, startLinking } from "@/client/linking";
import { paths } from "@/client/paths";
import { useLoaded } from "@/client/useLoaded";
import { words } from "@/copy/words";
import type { Channel } from "@/core/vocabulary";
import { BOOK_A_CALL_URL, SUPPORT_EMAIL } from "@/core/contact";
import { PLACED } from "@/core/destinations";
import { Button, Notice, Row, Screen, Spinner, Stack, Surface, Text, toast } from "@/ui";
import { PlacementPick } from "./PlacementPick";
import { useIds, WhenLoaded } from "./shared";

async function loadConnections(brandId: string) {
  const notReturned = await finishReturnedLink(brandId);
  const [links, platforms, brand] = await Promise.all([api.channels(brandId), api.platforms(brandId), api.brand(brandId)]);
  return { links, platforms, business: brand.name, notReturned };
}

// A person to help, right where people get stuck: a call booked straight
// into the calendar, or an email.
function StuckHelp({ business }: { business: string }) {
  const copy = words.settings.linked;
  const email = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(copy.emailSubject(business))}`;
  return (
    <Surface tone="soft">
      <Stack gap="sm">
        <Text role="label">{copy.stuckTitle}</Text>
        <Text role="caption" tone="muted">
          {copy.stuckNote}
        </Text>
        <Row wrap>
          <Button size="touch-inline" render={<a href={BOOK_A_CALL_URL} target="_blank" rel="noopener noreferrer" />}>
            {copy.bookCall}
          </Button>
          <Button size="touch-inline" variant="outline" render={<a href={email} />}>
            {copy.emailUs}
          </Button>
        </Row>
      </Stack>
    </Surface>
  );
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
      {({ links, platforms, business, notReturned }) => {
        const replaceLinks = (next: typeof links) => state.replace({ links: next, platforms, business, notReturned: null });
        async function change(channel: Channel, linked: boolean) {
          setBusy(channel);
          setFailed(null);
          try {
            const next = linked ? await api.disconnect(brandId, channel) : await startLinking(brandId, channel, paths.connections(brandId));
            if (!next) return;
            replaceLinks(next);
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
              {(failed || notReturned) && (
                <Stack gap="sm">
                  <Notice tone="caution">{failed ? copy.failed(names[failed]) : copy.returnFailed(names[notReturned ?? "instagram"])}</Notice>
                  <StuckHelp business={business} />
                </Stack>
              )}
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
                        {!link && canConnect && copy.accounts[channel] && (
                          <Text role="caption" tone="muted">
                            {copy.accounts[channel]}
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
                    {link && canPost && PLACED.includes(channel) && <PlacementPick brandId={brandId} link={link} onChosen={replaceLinks} />}
                  </Surface>
                );
              })}
              {!failed && !notReturned && <StuckHelp business={business} />}
            </Stack>
          </Screen>
        );
      }}
    </WhenLoaded>
  );
}
