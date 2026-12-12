"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { api } from "@/client/api";
import { paths } from "@/client/paths";
import { checkInTurn, NO_FAILURES, type PhotoFailures } from "@/client/photoJobs";
import { shrinkPhoto } from "@/client/shrinkPhoto";
import { useLoaded } from "@/client/useLoaded";
import { words } from "@/copy/words";
import type { Brand, Photo } from "@/core/contracts";
import { IDEA_MAKES, type IdeaMake } from "@/core/vocabulary";
import { Button, Choices, Field, Grid, Notice, PhotoPick, PhotoTile, Screen, Spinner, Stack, Text, TextArea, TextInput } from "@/ui";
import { PhotoFailureNotices } from "./PhotoFailureNotices";
import { useIds, WhenLoaded } from "./shared";

const SHORTEST_IDEA = 3;
const LONGEST_IDEA = 280;
const UPLOAD_BUDGET_MS = 60_000;
const REEL_PHOTOS = 4;

// The earliest day an idea can build up to, in the owner's own calendar.
function tomorrow(): string {
  const day = new Date(Date.now() + 86_400_000);
  return `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`;
}

async function loadIdea(brandId: string): Promise<{ brand: Brand; photos: Photo[] }> {
  const [brand, photos] = await Promise.all([api.brand(brandId), api.photos(brandId)]);
  return { brand, photos };
}

// The heart of the product: the customer says the thing in their own words,
// points at the photos that go with it, and posts come back on home.
export function IdeaScreen() {
  const router = useRouter();
  const { brandId } = useIds();
  const state = useLoaded(() => loadIdea(brandId));
  const fileInput = useRef<HTMLInputElement>(null);
  const [thought, setThought] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [makeWhat, setMakeWhat] = useState<IdeaMake>("set");
  const [eventDay, setEventDay] = useState("");
  const [checking, setChecking] = useState<string[]>([]);
  const [failures, setFailures] = useState<PhotoFailures>(NO_FAILURES);
  const [rejected, setRejected] = useState(0);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const copy = words.idea;

  function toggle(photoId: string) {
    setPicked((current) => (current.includes(photoId) ? current.filter((id) => id !== photoId) : [...current, photoId]));
  }

  // A photo added here is for this idea, so it arrives already picked.
  async function addFiles(files: FileList | null, brand: Brand, already: Photo[]) {
    const jobs = Array.from(files ?? []).map((file) => ({ run: async () => api.addPhoto(brandId, await shrinkPhoto(file)), preview: URL.createObjectURL(file) }));
    setChecking(jobs.map((job) => job.preview));
    setFailures(NO_FAILURES);
    setRejected(0);
    const result = await checkInTurn(jobs, already, UPLOAD_BUDGET_MS, (photos, remaining) => {
      state.replace({ brand, photos });
      setChecking(remaining.map((job) => job.preview));
    });
    const added = result.photos.filter((photo) => !already.some((known) => known.id === photo.id));
    setPicked((current) => [...current, ...added.filter((photo) => photo.verdict === "usable").map((photo) => photo.id)]);
    setRejected(added.filter((photo) => photo.verdict !== "usable").length);
    setFailures(result.failures);
    setChecking([]);
  }

  async function make() {
    setBusy(true);
    setFailed(false);
    try {
      await api.makeFromIdea(brandId, { thought: thought.trim(), photoIds: picked, make: makeWhat, eventDay: eventDay || null });
      router.push(paths.home(brandId));
    } catch {
      setFailed(true);
      setBusy(false);
    }
  }

  return (
    <WhenLoaded state={state}>
      {({ brand, photos }) => {
        const back = { href: paths.home(brandId), label: copy.back };
        if (brand.plan !== "paid") {
          return (
            <Screen context={copy.context} title={copy.title} back={back}>
              <Notice
                action={
                  <Button size="touch-inline" render={<Link href={paths.plan(brandId)} />}>
                    {copy.toPlan}
                  </Button>
                }
              >
                {copy.locked}
              </Notice>
            </Screen>
          );
        }

        const usable = photos.filter((photo) => photo.verdict === "usable" && photo.source === "own");
        const findsPictures = brand.imagePackages.includes("ai") || brand.imagePackages.includes("stock");
        const working = checking.length > 0;
        const reelShort = makeWhat === "reel" && (picked.length > 0 ? picked.length : findsPictures ? REEL_PHOTOS : usable.length) < REEL_PHOTOS;
        return (
          <Screen
            context={copy.context}
            title={copy.title}
            lead={copy.lead}
            back={back}
            next={copy.next}
            action={
              <Button size="touch" disabled={thought.trim().length < SHORTEST_IDEA || (usable.length === 0 && !findsPictures) || reelShort || working || busy} onClick={make}>
                {busy && <Spinner className="text-primary-foreground" />}
                {copy.action[makeWhat]}
              </Button>
            }
          >
            <Stack gap="lg">
              <Field label={copy.field} example={copy.example} htmlFor="idea">
                <TextArea id="idea" autoFocus maxLength={LONGEST_IDEA} value={thought} onChange={(event) => setThought(event.target.value)} />
              </Field>
              <Field label={copy.day} example={copy.dayExample} htmlFor="day">
                <TextInput id="day" type="date" min={tomorrow()} value={eventDay} onChange={(event) => setEventDay(event.target.value)} />
              </Field>
              <Stack gap="sm">
                <Text role="heading" as="h2">
                  {copy.make}
                </Text>
                <Choices label={copy.make} options={IDEA_MAKES.map((value) => ({ value, label: copy.makes[value] }))} value={makeWhat} onChange={setMakeWhat} />
              </Stack>
              <Stack gap="sm">
                <Stack gap="xs">
                  <Text role="heading" as="h2">
                    {copy.photos}
                  </Text>
                  <Text tone="muted">{usable.length > 0 ? copy.photosHint : findsPictures ? copy.noPhotosNeeded : copy.noPhotos}</Text>
                </Stack>
                <Grid columns={4}>
                  {usable.map((photo) => (
                    <PhotoPick key={photo.id} src={photo.url} label={photo.fileName} picked={picked.includes(photo.id)} onPick={() => toggle(photo.id)} />
                  ))}
                  {checking.map((preview) => (
                    <PhotoTile key={preview} src={preview} alt={words.photos.checking} verdict="checking" />
                  ))}
                </Grid>
                <input ref={fileInput} type="file" accept="image/*" multiple hidden onChange={(event) => addFiles(event.target.files, brand, photos)} />
                <div>
                  <Button size="touch-inline" variant="outline" disabled={working || busy} onClick={() => fileInput.current?.click()}>
                    {copy.addPhotos}
                  </Button>
                </div>
              </Stack>
              <PhotoFailureNotices failures={failures} />
              {reelShort && <Notice tone="caution">{copy.reelNeeds}</Notice>}
              {rejected > 0 && <Notice tone="caution">{copy.rejected(rejected)}</Notice>}
              {failed && <Notice tone="caution">{copy.failed}</Notice>}
            </Stack>
          </Screen>
        );
      }}
    </WhenLoaded>
  );
}
