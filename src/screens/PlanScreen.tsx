"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/client/api";
import { paths } from "@/client/paths";
import { useLoaded } from "@/client/useLoaded";
import { words } from "@/copy/words";
import { Button, Notice, Screen, Stack, Surface, Text, Tick } from "@/ui";
import { useCameFrom, useIds, WhenLoaded } from "./shared";

export function PlanScreen() {
  const router = useRouter();
  const { brandId } = useIds();
  const state = useLoaded(() => api.brand(brandId));
  const back = useCameFrom(brandId);
  const [busy, setBusy] = useState(false);
  const copy = words.plan;

  async function signOut() {
    await api.signOut();
    router.replace(paths.start());
  }

  async function subscribe() {
    setBusy(true);
    state.replace(await api.subscribe(brandId));
    setBusy(false);
  }

  return (
    <WhenLoaded state={state}>
      {(brand) => {
        const paid = brand.plan === "paid";
        return (
          <Screen
            title={copy.title}
            lead={copy.lead}
            back={{ href: back.href, label: back.label }}
            next={paid ? undefined : copy.next}
            action={
              paid ? (
                <Button size="touch" onClick={() => router.push(paths.home(brandId))}>
                  {copy.toHome}
                </Button>
              ) : (
                <Stack gap="sm">
                  <Button size="touch" disabled={busy} onClick={subscribe}>
                    {copy.action}
                  </Button>
                  <Button size="touch" variant="ghost" onClick={() => router.push(back.href)}>
                    {copy.later}
                  </Button>
                </Stack>
              )
            }
          >
            <Stack gap="lg">
              {paid && <Notice tone="positive">{copy.active}</Notice>}
              <Surface>
                <Stack gap="md">
                  <Text role="title" as="p">
                    {copy.price}
                  </Text>
                  <ul className="flex flex-col gap-3">
                    {copy.includes.map((line) => (
                      <Tick key={line} done>
                        {line}
                      </Tick>
                    ))}
                  </ul>
                </Stack>
              </Surface>
              {brand.accountId && (
                <div>
                  <Button variant="link" size="sm" className="px-0" onClick={signOut}>
                    {copy.signOut}
                  </Button>
                </div>
              )}
            </Stack>
          </Screen>
        );
      }}
    </WhenLoaded>
  );
}
