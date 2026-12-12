"use client";

import Link from "next/link";
import { Settings } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "@/client/api";
import { paths } from "@/client/paths";
import { useLoaded } from "@/client/useLoaded";
import { words } from "@/copy/words";
import type { Brand, Idea, Piece } from "@/core/contracts";
import type { PieceKind } from "@/core/vocabulary";
import { AskLink, Button, Choices, CountTabs, Notice, Row, Screen, Spinner, Stack, Surface, Text, toast } from "@/ui";
import { CalendarView } from "./HomeCalendar";
import { IdeasView } from "./HomeIdeas";
import { newestFirst, PieceSection, type Stage, stageOf } from "./HomeLists";
import { pieceAnchor, useIds, WhenLoaded } from "./shared";

// The mock makes a second lot of posts for a paying brand so home has
// something waiting. The real engine decides when to make more.
const NEXT_RUN = 2;

type Home = { brand: Brand; pieces: Piece[]; ideas: Idea[] };

async function loadHome(brandId: string): Promise<Home> {
  const brand = await api.brand(brandId);
  if (brand.plan === "paid") await api.makeSet(brandId, NEXT_RUN);
  const [pieces, ideas] = await Promise.all([api.pieces(brandId), api.ideas(brandId)]);
  return { brand, pieces, ideas };
}

type Grouping = "next" | "idea" | "calendar";
const GROUPINGS: Grouping[] = ["next", "idea", "calendar"];

type Filter = "all" | PieceKind;
const FILTERS: Filter[] = ["all", "photo_post", "carousel", "reel", "story"];
const STAGES: Stage[] = ["ready", "coming", "posted"];

// Home opens on the stage that needs the owner: anything waiting, then
// anything ready to go out.
function openingStage(pieces: Piece[]): Stage {
  if (pieces.some((piece) => stageOf(piece) === "ready")) return "ready";
  return pieces.some((piece) => stageOf(piece) === "coming") ? "coming" : "ready";
}

// The post the owner is coming back to after changing or posting it, named in
// the address. Its stage shows until they pick another.
function returningTo(pieces: Piece[]): Piece | undefined {
  return pieces.find((piece) => window.location.hash === `#${pieceAnchor(piece.id)}`);
}

function forgetReturn() {
  if (window.location.hash) window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
}

// Home polls while posts are being made or are on their way out.
function isSettled(loaded: Home): boolean {
  return !loaded.brand.isMaking && loaded.pieces.every((piece) => piece.isReady && piece.status !== "publishing");
}

export function HomeScreen() {
  const { brandId } = useIds();
  const state = useLoaded(() => loadHome(brandId), {
    pollMs: 1000,
    until: isSettled,
  });
  return <WhenLoaded state={state}>{(home) => <HomeBody {...home} onChange={state.replace} />}</WhenLoaded>;
}

type HomeBodyProps = Home & { onChange: (home: Home) => void };

function HomeBody({ brand, pieces, ideas, onChange }: HomeBodyProps) {
  const brandId = brand.id;
  const [filter, setFilter] = useState<Filter>("all");
  const [grouping, setGrouping] = useState<Grouping>("next");
  const [chosen, setChosen] = useState<Stage>(() => openingStage(pieces));
  const returning = returningTo(pieces);
  const stage = (returning && stageOf(returning)) ?? chosen;
  const returningId = returning?.id;
  useEffect(() => {
    if (returningId) document.getElementById(pieceAnchor(returningId))?.scrollIntoView({ block: "start" });
  }, [returningId, stage]);
  const copy = words.home;
  const locked = brand.plan !== "paid";
  const ready = newestFirst(pieces.filter((piece) => stageOf(piece) === "ready"));
  const making = Boolean(brand.isMaking) || ready.some((piece) => !piece.isReady);
  const canApproveAll = ready.length > 0 && !making && filter === "all";
  const canAsk = !locked && !making;
  const shown = newestFirst(pieces.filter((piece) => filter === "all" || piece.kind === filter));
  const inStage = (stage: Stage) => shown.filter((piece) => stageOf(piece) === stage);
  const emptyFor = (text: string) => (filter === "all" ? text : copy.noneOfKind(copy.filters[filter]));
  const labels = { ready: copy.ready, coming: copy.comingUp, posted: copy.posted };
  const empties = { ready: copy.nothingReady, coming: copy.nothingComing, posted: copy.nothingPosted };
  const tabs = STAGES.map((value) => ({ value, label: labels[value], count: inStage(value).length }));

  function choose(next: Stage) {
    forgetReturn();
    setChosen(next);
  }

  async function reject(piece: Piece) {
    const restoreTo = piece.status === "draft" ? "draft" : "approved";
    onChange({ brand, ideas, pieces: await api.reject(brandId, piece.id) });
    toast(copy.rejected, { action: { label: copy.undo, onClick: async () => onChange({ brand, ideas, pieces: await api.reject(brandId, piece.id, restoreTo) }) } });
  }

  async function approve(pieceId?: string) {
    onChange({ brand, ideas, pieces: await api.approve(brandId, pieceId) });
    if (!pieceId) choose("coming");
  }

  async function stopIdea(runNumber: number) {
    const after = await api.stopIdea(brandId, runNumber);
    onChange({ brand, pieces: after, ideas: await api.ideas(brandId) });
    toast(copy.stoppedToast);
  }

  // Opening a post from the calendar shows it in its stage, as returning does.
  function open(piece: Piece) {
    window.history.replaceState(window.history.state, "", `${window.location.pathname}${window.location.search}#${pieceAnchor(piece.id)}`);
    setGrouping("next");
  }

  const changed = (next: Piece) => onChange({ brand, ideas, pieces: pieces.map((piece) => (piece.id === next.id ? next : piece)) });

  return (
    <Screen
      home
      menu={
        <Link href={paths.settings(brandId)} className="-mr-2 flex h-11 items-center gap-1.5 px-2 outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
          <Settings className="size-5" />
          <Text role="label" as="span">
            {words.settings.open}
          </Text>
        </Link>
      }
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
              <Button size="touch-inline" render={<Link href={paths.plan(brandId, "home")} />}>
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
        {pieces.length > 0 && <Choices size="compact" label={copy.groupBy} options={GROUPINGS.map((value) => ({ value, label: copy.groupings[value] }))} value={grouping} onChange={setGrouping} />}
        {grouping === "calendar" && <CalendarView pieces={pieces} onOpen={open} />}
        {grouping === "idea" && <IdeasView ideas={ideas} pieces={pieces} onStop={stopIdea} onApprove={approve} onReject={reject} onChanged={changed} />}
        {grouping === "next" && (
          <CountTabs label={copy.stages} tabs={tabs} value={stage} onChange={choose}>
            <Stack gap="lg">
              {pieces.length > 0 && (
                <Choices
                  size="compact"
                  label={copy.show}
                  options={FILTERS.map((value) => ({
                    value,
                    label: copy.filters[value],
                  }))}
                  value={filter}
                  onChange={setFilter}
                />
              )}
              <PieceSection
                stage={stage}
                empty={stage === "ready" && brand.isMaking ? "" : emptyFor(empties[stage])}
                pieces={inStage(stage)}
                onApprove={approve}
                onReject={reject}
                onChanged={changed}
                top={
                  stage === "ready" &&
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
            </Stack>
          </CountTabs>
        )}
      </Stack>
    </Screen>
  );
}
