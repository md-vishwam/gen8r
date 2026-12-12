"use client";

import { useState } from "react";
import { words } from "@/copy/words";
import type { Idea, Piece } from "@/core/contracts";
import { Button, Row, Stack, Surface, Text } from "@/ui";
import { type Actions, HomeCard, newestFirst, stageOf } from "./HomeLists";

type IdeaState = keyof typeof words.home.ideaStatus;

function stateOf(idea: Idea | undefined, posts: Piece[]): IdeaState {
  if (idea?.stoppedAt) return "stopped";
  if (posts.some((piece) => stageOf(piece) === "ready")) return "waiting";
  return posts.some(
    (piece) => stageOf(piece) === "coming" || piece.status === "publishing",
  )
    ? "going"
    : "done";
}

const TONE: Record<IdeaState, "muted" | "positive" | "signal" | "caution"> = {
  stopped: "muted",
  done: "positive",
  going: "signal",
  waiting: "caution",
};

// One idea: what the owner said, the day it builds up to, how far its posts
// have got, and a way to stop what has not gone out.
function IdeaCard({
  idea,
  thought,
  posts,
  onStop,
  ...actions
}: Actions & {
  idea: Idea | undefined;
  thought: string | null;
  posts: Piece[];
  onStop: () => Promise<void>;
}) {
  const copy = words.home;
  const [open, setOpen] = useState(false);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const count = (stage: string) =>
    posts.filter((piece) => stageOf(piece) === stage).length;
  const left = posts.filter((piece) =>
    ["draft", "approved", "publish_failed"].includes(piece.status),
  ).length;
  const state = stateOf(idea, posts);

  async function stop() {
    setBusy(true);
    await onStop();
    setBusy(false);
    setAsking(false);
  }

  return (
    <Stack gap="md">
      <Surface>
        <Stack gap="sm">
          <Row className="justify-between gap-3">
            <Text role="caption" tone="muted">
              {thought ? copy.yourIdea : copy.fromPhotos}
            </Text>
            <Text role="caption" tone={TONE[state]}>
              {copy.ideaStatus[state]}
            </Text>
          </Row>
          {thought && (
            <Text role="label" clamp={3}>
              {thought}
            </Text>
          )}
          {idea?.eventDay && (
            <Text role="caption">{copy.buildsUpTo(idea.eventDay)}</Text>
          )}
          <Text role="caption" tone="muted">
            {copy.ideaCounts(count("posted"), count("coming"), count("ready"))}
          </Text>
          {asking ? (
            <Stack gap="sm">
              <Text role="label">{copy.stopConfirm(left)}</Text>
              <Row wrap>
                <Button
                  size="touch-inline"
                  variant="destructive"
                  disabled={busy}
                  onClick={stop}
                >
                  {copy.stopYes}
                </Button>
                <Button
                  size="touch-inline"
                  variant="outline"
                  disabled={busy}
                  onClick={() => setAsking(false)}
                >
                  {copy.stopNo}
                </Button>
              </Row>
            </Stack>
          ) : (
            <Row wrap>
              <Button
                size="touch-inline"
                variant="outline"
                onClick={() => setOpen(!open)}
              >
                {open ? copy.hidePosts : copy.seePosts}
              </Button>
              {left > 0 && state !== "stopped" && (
                <Button
                  size="sm"
                  variant="link"
                  className="px-0"
                  onClick={() => setAsking(true)}
                >
                  {copy.stop}
                </Button>
              )}
            </Row>
          )}
        </Stack>
      </Surface>
      {open &&
        posts.map((piece) => {
          const stage = stageOf(piece);
          return stage ? (
            <HomeCard key={piece.id} piece={piece} stage={stage} {...actions} />
          ) : null;
        })}
    </Stack>
  );
}

// Home grouped by idea, newest first, each with how far its posts have got.
export function IdeasView({
  ideas,
  pieces,
  onStop,
  ...actions
}: Actions & {
  ideas: Idea[];
  pieces: Piece[];
  onStop: (runNumber: number) => Promise<void>;
}) {
  const runs = [
    ...new Set(newestFirst(pieces).map((piece) => piece.runNumber)),
  ];
  if (runs.length === 0) return <Text tone="muted">{words.home.noIdeas}</Text>;
  return (
    <Stack gap="lg">
      {runs.map((runNumber) => {
        const posts = newestFirst(
          pieces.filter((piece) => piece.runNumber === runNumber),
        );
        return (
          <IdeaCard
            key={runNumber}
            idea={ideas.find((idea) => idea.runNumber === runNumber)}
            thought={posts[0]?.thought ?? null}
            posts={posts}
            onStop={() => onStop(runNumber)}
            {...actions}
          />
        );
      })}
    </Stack>
  );
}
