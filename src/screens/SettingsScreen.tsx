"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { api } from "@/client/api";
import { paths } from "@/client/paths";
import { useLoaded } from "@/client/useLoaded";
import { words } from "@/copy/words";
import { Button, Screen, Stack, Text } from "@/ui";
import { useIds, WhenLoaded } from "./shared";

function SettingsRow({ href, title, note }: { href: string; title: string; note: string }) {
  return (
    <Link href={href} className="flex min-h-16 items-center justify-between gap-3 rounded-panel bg-muted px-4 py-3 outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
      <span className="flex flex-col">
        <Text role="label" as="span">
          {title}
        </Text>
        <Text role="caption" tone="muted" as="span">
          {note}
        </Text>
      </span>
      <ChevronRight className="size-5 shrink-0" />
    </Link>
  );
}

// Everything that is not a post: the brand, the accounts posts go to, the plan.
export function SettingsScreen() {
  const router = useRouter();
  const { brandId } = useIds();
  const state = useLoaded(async () => {
    const [links, brand] = await Promise.all([api.channels(brandId), api.brand(brandId)]);
    return { links, brand };
  });
  const copy = words.settings;

  async function signOut() {
    await api.signOut();
    router.replace(paths.start());
  }

  return (
    <WhenLoaded state={state}>
      {({ links, brand }) => (
        <Screen title={copy.title} lead={copy.lead} back={{ href: paths.home(brandId), label: words.common.backToHome }}>
          <Stack gap="sm">
            <SettingsRow href={paths.brandKit(brandId)} title={copy.brandKit} note={copy.brandKitNote} />
            <SettingsRow href={paths.pictures(brandId)} title={copy.pictures} note={copy.picturesNote(brand.imagePackages.map((item) => copy.images.packages[item].title))} />
            <SettingsRow href={paths.connections(brandId)} title={copy.connections} note={copy.connectionsNote(links.length)} />
            <SettingsRow href={paths.plan(brandId, "settings")} title={copy.plan} note={copy.planNote} />
            <SettingsRow href={paths.help(brandId, "settings")} title={copy.help} note={copy.helpNote} />
          </Stack>
          <Button variant="link" size="sm" className="self-start px-0" onClick={signOut}>
            {copy.signOut}
          </Button>
        </Screen>
      )}
    </WhenLoaded>
  );
}
