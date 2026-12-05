"use client";

import Link from "next/link";
import { useState } from "react";
import { api, type Scenario } from "@/client/api";
import { paths } from "@/client/paths";
import { Button, Choices, Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger, Stack, Text } from "@/ui";

// Mock only. Switches the fake engine between normal, slow and broken so the
// path can be watched under each.
const GROUPS = {
  speed: { label: "Engine speed", options: [["real", "Real time"], ["fast", "20x faster"], ["instant", "Instant"]] },
  website: { label: "Their website", options: [["readable", "Readable"], ["chaotic", "Chaotic"], ["none", "None"]] },
  photos: { label: "Their photos", options: [["all_usable", "All usable"], ["some_rejected", "Some rejected"]] },
  publish: { label: "Publishing", options: [["confirmed", "Goes live"], ["rejected", "Platform rejects it"]] },
} as const;

type GroupKey = keyof typeof GROUPS;

export function MockControls() {
  const [scenario, setScenario] = useState<Scenario | null>(null);

  async function open(isOpen: boolean) {
    if (isOpen) setScenario(await api.scenario());
  }

  async function change(key: GroupKey, value: string) {
    setScenario(await api.setScenario({ [key]: value }));
  }

  return (
    <Sheet onOpenChange={open}>
      <SheetTrigger render={<Button variant="secondary" size="sm" className="fixed top-5 right-4 z-20 rounded-full opacity-80" />}>Mock</SheetTrigger>
      <SheetContent side="bottom" className="mx-auto max-w-md rounded-t-3xl px-5 pb-8">
        <SheetHeader className="px-0">
          <SheetTitle>Mock controls</SheetTitle>
          <SheetDescription>These change how the fake engine behaves. They are not part of the product.</SheetDescription>
        </SheetHeader>
        <Stack gap="md">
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
          </div>
        </Stack>
      </SheetContent>
    </Sheet>
  );
}
