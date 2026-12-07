"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { api, ApiError } from "@/client/api";
import { paths } from "@/client/paths";
import { shrinkPhoto } from "@/client/shrinkPhoto";
import { useLoaded } from "@/client/useLoaded";
import { words } from "@/copy/words";
import type { Photo } from "@/core/contracts";
import { Button, Grid, Notice, PhotoTile, Screen, Spinner, Stack, Text } from "@/ui";
import { TOTAL_STEPS, useIds, WhenLoaded } from "./shared";

const MAX_PHOTOS = 10;
const CHECK_BUDGET_MS = 20_000;
const REEL_MINIMUM = 4;
const SAMPLE_NAMES = ["garland-swing.jpg", "floral-arch.jpg", "table-setting.jpg", "evening-lights.jpg", "sweet-tray.jpg"];

type Job = { run: () => Promise<Photo>; preview: string };
type Failures = { unreadable: number; tooLarge: number; notSent: number };

const NO_FAILURES: Failures = { unreadable: 0, tooLarge: 0, notSent: 0 };

// Every photo that fails is counted under a reason the screen can explain.
function reasonFor(error: unknown): keyof Failures {
  if (error instanceof ApiError && error.code === "unreadable_photo") return "unreadable";
  if (error instanceof ApiError && error.code === "too_large") return "tooLarge";
  return "notSent";
}

// Photos go up one at a time so each gets its verdict as it lands, and the
// batch stops when the time allowed for a first run is spent.
async function checkInTurn(jobs: Job[], already: Photo[], onProgress: (photos: Photo[], remaining: Job[]) => void) {
  const started = Date.now();
  const failures = { ...NO_FAILURES };
  let photos = already;
  for (const [index, job] of jobs.entries()) {
    if (Date.now() - started > CHECK_BUDGET_MS) return { stoppedAt: index, failures };
    try {
      photos = [...photos, await job.run()];
    } catch (error) {
      failures[reasonFor(error)] += 1;
    }
    onProgress(photos, jobs.slice(index + 1));
  }
  return { stoppedAt: null, failures };
}

export function PhotosScreen() {
  const router = useRouter();
  const { brandId } = useIds();
  const state = useLoaded(() => api.photos(brandId));
  const fileInput = useRef<HTMLInputElement>(null);
  const [checking, setChecking] = useState<string[]>([]);
  const [outOfTime, setOutOfTime] = useState<number | null>(null);
  const [failures, setFailures] = useState<Failures>(NO_FAILURES);
  const [busy, setBusy] = useState(false);
  const copy = words.photos;

  async function runJobs(jobs: Job[], already: Photo[]) {
    setChecking(jobs.map((job) => job.preview));
    setFailures(NO_FAILURES);
    const result = await checkInTurn(jobs, already, (photos, remaining) => {
      state.replace(photos);
      setChecking(remaining.map((job) => job.preview));
    });
    setFailures(result.failures);
    if (result.stoppedAt !== null) setOutOfTime(result.stoppedAt);
    setChecking([]);
  }

  function chooseFiles(files: FileList | null, already: Photo[]) {
    const room = MAX_PHOTOS - already.length;
    const picked = Array.from(files ?? []).slice(0, room);
    runJobs(picked.map((file) => ({ run: async () => api.addPhoto(brandId, await shrinkPhoto(file)), preview: URL.createObjectURL(file) })), already);
  }

  function addSamples(already: Photo[]) {
    const names = SAMPLE_NAMES.slice(0, MAX_PHOTOS - already.length);
    runJobs(names.map((name) => ({ run: () => api.addSamplePhoto(brandId, name), preview: `/samples/${name}` })), already);
  }

  async function finish() {
    setBusy(true);
    await api.finishPhotos(brandId);
    await api.makeSet(brandId, 1);
    router.push(paths.making(brandId));
  }

  return (
    <WhenLoaded state={state}>
      {(photos) => {
        const usable = photos.filter((photo) => photo.verdict === "usable").length;
        const working = checking.length > 0;
        return (
          <Screen
            context={words.common.step(3, TOTAL_STEPS)}
            progress={3 / TOTAL_STEPS}
            title={copy.title}
            lead={copy.lead}
            next={copy.next}
            action={
              <Button size="touch" disabled={working || busy} onClick={finish}>
                {busy && <Spinner className="text-primary-foreground" />}
                {usable > 0 ? copy.action : copy.skip}
              </Button>
            }
          >
            <Stack gap="lg">
              <Stack gap="sm">
                <input ref={fileInput} type="file" accept="image/*" multiple hidden onChange={(event) => chooseFiles(event.target.files, photos)} />
                <Button size="touch" variant="outline" disabled={working || photos.length >= MAX_PHOTOS} onClick={() => fileInput.current?.click()}>
                  {copy.choose}
                </Button>
                <Button size="touch" variant="ghost" disabled={working || photos.length >= MAX_PHOTOS} onClick={() => addSamples(photos)}>
                  {copy.samples}
                </Button>
                <Text role="caption" tone="muted" align="center">
                  {copy.samplesHint}
                </Text>
              </Stack>
              {(photos.length > 0 || working) && (
                <Grid columns={3}>
                  {photos.map((photo) => (
                    <PhotoTile key={photo.id} src={photo.url} alt={photo.fileName} verdict={photo.verdict} reason={photo.rejectReason} />
                  ))}
                  {checking.map((preview) => (
                    <PhotoTile key={preview} src={preview} alt={copy.checking} verdict="checking" />
                  ))}
                </Grid>
              )}
              {photos.length > 0 && !working && usable === 0 && <Notice tone="caution">{copy.noneUsable}</Notice>}
              {failures.tooLarge > 0 && <Notice tone="caution">{copy.tooLarge(failures.tooLarge)}</Notice>}
              {failures.unreadable > 0 && <Notice tone="caution">{copy.unreadable(failures.unreadable)}</Notice>}
              {failures.notSent > 0 && <Notice tone="caution">{copy.notSent(failures.notSent)}</Notice>}
              {outOfTime !== null && <Notice>{copy.outOfTime(outOfTime)}</Notice>}
              {usable > 0 && (
                <Stack gap="xs">
                  <Text role="heading">{copy.usable(usable)}</Text>
                  <Text tone="muted">{usable >= REEL_MINIMUM ? copy.reelReady : copy.reelHint(REEL_MINIMUM - usable)}</Text>
                </Stack>
              )}
            </Stack>
          </Screen>
        );
      }}
    </WhenLoaded>
  );
}
