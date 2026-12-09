"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, ApiError } from "@/client/api";
import { paths } from "@/client/paths";
import { useLoaded } from "@/client/useLoaded";
import { words } from "@/copy/words";
import { fullCaption } from "@/core/hashtags";
import type { Channel } from "@/core/vocabulary";
import { Button, Choices, Notice, Screen, Spinner, Stack, Text } from "@/ui";
import { PieceMedia } from "./PieceMedia";
import { TOTAL_STEPS, useIds, useReturn, WhenLoaded } from "./shared";

// Only the accounts a post can go to yet are offered.
async function loadPublish(brandId: string, pieceId: string) {
  const [piece, links, platforms] = await Promise.all([api.piece(pieceId), api.channels(brandId), api.platforms(brandId)]);
  const postable = new Set(platforms.filter((platform) => platform.canPost).map((platform) => platform.channel));
  return { piece, channels: links.filter((link) => postable.has(link.channel)) };
}

export function PublishScreen() {
  const router = useRouter();
  const { brandId, pieceId } = useIds();
  const back = useReturn(brandId, pieceId);
  const fromHome = back.from === "home";
  const state = useLoaded(() => loadPublish(brandId, pieceId), { pollMs: 1000, until: (loaded) => loaded.piece.status !== "publishing" });
  const [chosen, setChosen] = useState<Channel | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const copy = words.publish;

  return (
    <WhenLoaded state={state}>
      {({ piece, channels }) => {
        const channel = chosen ?? channels[0]?.channel ?? null;
        const channelName = channel ? words.connect.channels[channel] : "";
        const status = piece.status;
        const latest = piece.deliveries.filter((delivery) => delivery.status !== "downloaded").at(-1);
        const unconfirmed = status === "publish_failed" && latest?.rejectReason === "unconfirmed";

        async function post() {
          if (!channel) return;
          setProblem(null);
          try {
            state.replace({ piece: await api.publish(pieceId, channel), channels });
            state.reload();
          } catch (failure) {
            setProblem(failure instanceof ApiError && failure.code === "not_ready" && piece.kind === "reel" ? copy.reelsLater : copy.notSent);
          }
        }

        const action =
          status === "published" ? (
            <Button size="touch" onClick={() => router.push(fromHome ? back.href : paths.plan(brandId))}>
              {fromHome ? copy.backToPosts : copy.done}
            </Button>
          ) : status === "publishing" ? (
            <Button size="touch" disabled>
              <Spinner className="text-primary-foreground" />
              {words.set.publishing}
            </Button>
          ) : (
            <Button size="touch" disabled={!channel} onClick={post}>
              {status === "publish_failed" ? copy.retry : fromHome ? copy.homeAction(channelName) : copy.action(channelName)}
            </Button>
          );

        return (
          <Screen
            context={fromHome ? undefined : words.common.step(8, TOTAL_STEPS)}
            progress={fromHome ? undefined : 1}
            title={fromHome ? copy.homeTitle : copy.title}
            lead={copy.lead}
            back={{ href: back.href, label: back.label }}
            next={status === "publishing" ? copy.next : undefined}
            action={action}
          >
            <Stack gap="lg">
              {piece.videoUrl && (
                <Notice
                  action={
                    <Button size="sm" variant="link" className="justify-start px-0" render={<a href={`${piece.videoUrl}&download`} download />}>
                      {copy.download}
                    </Button>
                  }
                >
                  {copy.reelDownload}
                </Notice>
              )}
              {status === "publishing" && <Notice>{copy.posting(channelName)}</Notice>}
              {status === "published" && (
                <Notice
                  tone="positive"
                  action={
                    latest?.permalink ? (
                      <Button size="sm" variant="link" className="justify-start px-0" render={<a href={latest.permalink} target="_blank" rel="noopener noreferrer" />}>
                        {copy.seeIt(channelName)}
                      </Button>
                    ) : undefined
                  }
                >
                  {copy.posted(channelName)}
                </Notice>
              )}
              {status === "publish_failed" && <Notice tone="danger">{unconfirmed ? copy.unconfirmed(channelName) : copy.failed(channelName)}</Notice>}
              {problem && <Notice tone="caution">{problem}</Notice>}
              <PieceMedia piece={piece} />
              <Text tone="muted" className="whitespace-pre-line">
                {fullCaption(piece.caption, piece.hashtags, piece.hasGen8rMark ? [copy.tag] : [])}
              </Text>
              {channels.length > 1 && status !== "published" && (
                <Stack gap="sm">
                  <Text role="label">{copy.where}</Text>
                  <Choices label={copy.where} options={channels.map((link) => ({ value: link.channel, label: words.connect.channels[link.channel] }))} value={channel} onChange={setChosen} />
                </Stack>
              )}
              {channels.length === 0 && (
                <Notice
                  tone="caution"
                  action={
                    <Button size="touch-inline" variant="outline" render={<Link href={paths.connect(brandId)} />}>
                      {words.connect.title}
                    </Button>
                  }
                >
                  {copy.needChannel}
                </Notice>
              )}
              {piece.hasGen8rMark && status !== "published" && (
                <Notice
                  action={
                    <Button size="sm" variant="link" className="justify-start px-0" render={<Link href={paths.plan(brandId)} />}>
                      {words.set.removeMark}
                    </Button>
                  }
                >
                  {copy.markNotice}
                </Notice>
              )}
            </Stack>
          </Screen>
        );
      }}
    </WhenLoaded>
  );
}
