"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, ApiError } from "@/client/api";
import { paths } from "@/client/paths";
import { useLoaded } from "@/client/useLoaded";
import { words } from "@/copy/words";
import type { Delivery } from "@/core/contracts";
import { needsPlacement, takes } from "@/core/destinations";
import { fullCaption } from "@/core/hashtags";
import type { Channel } from "@/core/vocabulary";
import { Button, Choices, Notice, Screen, Spinner, Stack, Text } from "@/ui";
import { PieceMedia } from "./PieceMedia";
import { TOTAL_STEPS, useIds, useReturn, WhenLoaded } from "./shared";

// Only the accounts this post can go to are offered: the platform takes this
// kind of post and knows where on the account it lands.
async function loadPublish(brandId: string, pieceId: string) {
  const [piece, links, platforms] = await Promise.all([api.piece(pieceId), api.channels(brandId), api.platforms(brandId)]);
  const postable = new Set(platforms.filter((platform) => platform.canPost).map((platform) => platform.channel));
  const fits = links.filter((link) => postable.has(link.channel) && takes(link.channel, piece.kind));
  return { piece, channels: fits.filter((link) => !needsPlacement(link.channel) || link.placementKey), unplaced: fits.filter((link) => needsPlacement(link.channel) && !link.placementKey) };
}

// The newest answer from each platform the post was sent to, in send order.
function latestPerChannel(deliveries: Delivery[]): Delivery[] {
  const sent = deliveries.filter((delivery) => delivery.status !== "downloaded");
  return sent.filter((delivery, index) => !sent.slice(index + 1).some((later) => later.channel === delivery.channel));
}

// One line per platform when a post went to several: live with a link, still
// posting, or turned down. The box reads green once any platform has it.
function DeliveryList({ answers }: { answers: Delivery[] }) {
  const copy = words.publish;
  const names = words.connect.channels;
  const tone = answers.some((answer) => answer.status === "confirmed") ? "positive" : answers.every((answer) => answer.status === "rejected") ? "danger" : "info";
  const lines = answers.map((answer) => {
    const name = names[answer.channel];
    if (answer.status === "confirmed") return copy.liveOn(name);
    if (answer.status === "rejected") return answer.rejectReason === "unconfirmed" ? copy.unconfirmed(name) : copy.refusedOn(name);
    return copy.posting(name);
  });
  const links = answers.filter((answer) => answer.permalink);
  return (
    <Notice
      tone={tone}
      action={
        links.length > 0 ? (
          <Stack gap="xs">
            {links.map((answer) => (
              <Button key={answer.id} size="sm" variant="link" className="justify-start px-0" render={<a href={answer.permalink ?? ""} target="_blank" rel="noopener noreferrer" />}>
                {copy.seeIt(names[answer.channel])}
              </Button>
            ))}
          </Stack>
        ) : undefined
      }
    >
      {lines.join(" ")}
    </Notice>
  );
}

export function PublishScreen() {
  const router = useRouter();
  const { brandId, pieceId } = useIds();
  const back = useReturn(brandId, pieceId);
  const fromHome = back.from === "home";
  const state = useLoaded(() => loadPublish(brandId, pieceId), { pollMs: 1000, until: (loaded) => loaded.piece.status !== "publishing" });
  const [left, setLeft] = useState<Channel[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const copy = words.publish;

  return (
    <WhenLoaded state={state}>
      {({ piece, channels, unplaced }) => {
        const names = words.connect.channels;
        const going = channels.map((link) => link.channel).filter((channel) => !left.includes(channel));
        const channelName = going.length === 1 ? names[going[0]] : copy.accounts(going.length);
        const status = piece.status;
        const answers = latestPerChannel(piece.deliveries);
        const unconfirmed = status === "publish_failed" && answers.some((delivery) => delivery.rejectReason === "unconfirmed");
        const toggle = (channel: Channel) => setLeft((current) => (current.includes(channel) ? current.filter((item) => item !== channel) : [...current, channel]));

        async function post() {
          if (going.length === 0) return;
          setProblem(null);
          try {
            state.replace({ piece: await api.publish(pieceId, going), channels, unplaced });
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
            <Button size="touch" disabled={going.length === 0} onClick={post}>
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
              {answers.length > 1 && <DeliveryList answers={answers} />}
              {answers.length <= 1 && status === "publishing" && <Notice>{copy.posting(names[answers[0]?.channel ?? going[0] ?? "instagram"])}</Notice>}
              {answers.length <= 1 && status === "published" && (
                <Notice
                  tone="positive"
                  action={
                    answers[0]?.permalink ? (
                      <Button size="sm" variant="link" className="justify-start px-0" render={<a href={answers[0].permalink} target="_blank" rel="noopener noreferrer" />}>
                        {copy.seeIt(names[answers[0].channel])}
                      </Button>
                    ) : undefined
                  }
                >
                  {copy.posted(names[answers[0]?.channel ?? "instagram"])}
                </Notice>
              )}
              {answers.length <= 1 && status === "publish_failed" && <Notice tone="danger">{unconfirmed ? copy.unconfirmed(names[answers[0]?.channel ?? "instagram"]) : copy.failed(names[answers[0]?.channel ?? "instagram"])}</Notice>}
              {problem && <Notice tone="caution">{problem}</Notice>}
              <PieceMedia piece={piece} />
              <Text tone="muted" className="whitespace-pre-line">
                {piece.kind === "story" ? copy.storyNoCaption : fullCaption(piece.caption, piece.hashtags, piece.hasGen8rMark ? [copy.tag] : [])}
              </Text>
              {channels.length > 1 && status !== "published" && status !== "publishing" && (
                <Stack gap="sm">
                  <Text role="label">{copy.where}</Text>
                  <Choices label={copy.where} options={channels.map((link) => ({ value: link.channel, label: names[link.channel] }))} value={null} many={going} onChange={toggle} />
                </Stack>
              )}
              {unplaced.length > 0 && status !== "published" && (
                <Notice
                  tone="caution"
                  action={
                    <Button size="sm" variant="link" className="justify-start px-0" render={<Link href={paths.connections(brandId)} />}>
                      {words.settings.connections}
                    </Button>
                  }
                >
                  {copy.unplaced(unplaced.map((link) => names[link.channel]).join(", "))}
                </Notice>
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
