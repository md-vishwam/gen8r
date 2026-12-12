"use client";

import Link from "next/link";
import { useState } from "react";
import { api, type Scenario } from "@/client/api";
import { paths } from "@/client/paths";
import { Button, Choices, Row, Swatches, useLook, Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger, Stack, Text, toast } from "@/ui";

// Dev only. Says which parts are real, and switches the stand-in engine
// between normal, slow and broken so the path can be watched under each.
const GROUPS = {
  speed: { label: "Engine speed", options: [["real", "Real time"], ["fast", "20x faster"], ["instant", "Instant"]] },
  website: { label: "Their website", options: [["readable", "Readable"], ["chaotic", "Chaotic"], ["none", "None"]] },
  photos: { label: "Their photos", options: [["all_usable", "All usable"], ["some_rejected", "Some rejected"]] },
  publish: { label: "Publishing", options: [["confirmed", "Goes live"], ["rejected", "Platform rejects it"]] },
} as const;

const LOOKS = [
  { value: "default", label: "Default" },
  { value: "colour", label: "My colour" },
] as const;
const BRAND_COLOURS = ["#1f4e79", "#7304cd", "#8a3b2a", "#2f6b5e", "#f2c230"];

type GroupKey = keyof typeof GROUPS;

export function MockControls() {
  const [scenario, setScenario] = useState<Scenario | null>(null);
  const [look, setLook] = useLook();

  async function open(isOpen: boolean) {
    if (isOpen) setScenario(await api.scenario());
  }

  // Does what the host's scheduler does every few minutes, for every brand.
  async function postDue() {
    const round = await api.postDue();
    toast(`Posted ${round.posted}, failed ${round.failed}, still waiting ${round.waiting}`);
  }

  // Does what the host's scheduler does about once an hour, for every brand.
  async function makeDue(aheadDays: number) {
    const round = await api.makeDue(aheadDays);
    toast(`Read numbers for ${round.resultsRead} posts. Made ${round.made} sets; ${round.waiting} brands not due or waiting on the owner`);
  }

  async function change(key: GroupKey, value: string) {
    setScenario(await api.setScenario({ [key]: value }));
  }

  return (
    <Sheet onOpenChange={open}>
      <SheetTrigger render={<Button variant="secondary" size="sm" className="fixed top-5 left-1/2 z-20 -translate-x-1/2 rounded-full opacity-80" />}>Dev</SheetTrigger>
      <SheetContent side="bottom" className="mx-auto max-w-md rounded-t-3xl px-5 pb-8">
        <SheetHeader className="px-0">
          <SheetTitle>Dev controls</SheetTitle>
          <SheetDescription>Not part of the product. The scenarios below only change the stand-in parts.</SheetDescription>
        </SheetHeader>
        <Stack gap="md">
          {scenario?.parts && (
            <Stack gap="xs">
              {Object.entries(scenario.parts).map(([part, state]) => (
                <Row key={part} className="justify-between">
                  <Text role="caption">{part}</Text>
                  <Text role="caption" tone={state.startsWith("real") ? "positive" : "muted"}>
                    {state}
                  </Text>
                </Row>
              ))}
            </Stack>
          )}
          <Stack gap="sm">
            <Text role="label">App look</Text>
            <Choices size="compact" label="App look" options={LOOKS} value={look.look} onChange={(value) => setLook({ ...look, look: value })} />
            {look.look === "colour" && <Swatches label="Brand colour" colors={BRAND_COLOURS} value={look.colour} onChange={(colour) => setLook({ ...look, colour })} />}
          </Stack>
          {(Object.keys(GROUPS) as GroupKey[]).map((key) => (
            <Stack gap="sm" key={key}>
              <Text role="label">{GROUPS[key].label}</Text>
              <Choices size="compact" label={GROUPS[key].label} options={GROUPS[key].options.map(([value, label]) => ({ value, label }))} value={scenario ? scenario[key] : null} onChange={(value) => change(key, value)} />
            </Stack>
          ))}
          <div className="flex flex-wrap gap-2 pt-2">
            <Button variant="outline" size="touch-inline" render={<Link href={paths.start()} />}>
              Start again
            </Button>
            <Button variant="outline" size="touch-inline" render={<Link href={paths.steps()} />}>
              Step log
            </Button>
            <Button variant="outline" size="touch-inline" render={<Link href={paths.gallery()} />}>
              Components
            </Button>
            <Button variant="outline" size="touch-inline" onClick={postDue}>
              Post what is due
            </Button>
            <Button variant="outline" size="touch-inline" onClick={() => makeDue(0)}>
              Make what is due
            </Button>
            <Button variant="outline" size="touch-inline" onClick={() => makeDue(14)}>
              Make what is due in 2 weeks
            </Button>
          </div>
        </Stack>
      </SheetContent>
    </Sheet>
  );
}
