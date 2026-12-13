import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronLeft } from "lucide-react";
import { cn } from "cn";
import { Text } from "./text";

// The parts of Gen8r's own admin pages. Wider than the owner's app, because
// these pages are read at a desk across many brands at once, and they scroll
// sideways on a phone rather than squeezing.

type NavItem = { href: string; label: string; isCurrent: boolean };

type FrameProps = {
  badge: string;
  nav: NavItem[];
  title: string;
  lead?: string;
  back?: { href: string; label: string };
  action?: ReactNode;
  children: ReactNode;
};

export function AdminFrame({
  badge,
  nav,
  title,
  lead,
  back,
  action,
  children,
}: FrameProps) {
  return (
    <div className="min-h-dvh">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-5 py-3 sm:flex-row sm:items-center sm:gap-6">
          <div className="flex items-center gap-2">
            <span className="type-wordmark flex items-center gap-0.5">
              gen<span className="type-wordmark-eight">8</span>r
            </span>
            <span className="rounded-full bg-foreground px-2 py-0.5 type-caption text-background">
              {badge}
            </span>
          </div>
          <nav className="-mx-1 flex gap-1 overflow-x-auto">
            {nav.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                aria-current={item.isCurrent ? "page" : undefined}
                className={cn(
                  "rounded-full px-3 py-1.5 type-label whitespace-nowrap",
                  item.isCurrent
                    ? "bg-muted text-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
      </header>
      <main className="mx-auto flex max-w-6xl flex-col gap-8 px-5 pt-6 pb-16">
        <div className="flex flex-col gap-3">
          {back && (
            <Link
              href={back.href}
              className="-ml-1 flex w-fit items-center gap-1 text-muted-foreground hover:text-foreground"
            >
              <ChevronLeft className="size-4" />
              <Text role="label" as="span" tone="muted">
                {back.label}
              </Text>
            </Link>
          )}
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-col gap-1">
              <Text role="title" as="h1">
                {title}
              </Text>
              {lead && <Text tone="muted">{lead}</Text>}
            </div>
            {action}
          </div>
        </div>
        {children}
      </main>
    </div>
  );
}

export function AdminSection({
  title,
  aside,
  children,
}: {
  title: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <Text role="heading" as="h2">
          {title}
        </Text>
        {aside}
      </div>
      {children}
    </section>
  );
}

export function StatGrid({ children }: { children: ReactNode }) {
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{children}</div>
  );
}

export function Stat({
  label,
  value,
  note,
  tone = "default",
  isText = false,
}: {
  label: string;
  value: string;
  note?: string;
  tone?: "default" | "danger" | "caution";
  // Words, such as an email address, are set smaller and may break anywhere.
  isText?: boolean;
}) {
  return (
    <div className="flex flex-col gap-1 rounded-panel p-4 ring-1 ring-border">
      <Text role="caption" tone="muted">
        {label}
      </Text>
      <Text
        role={isText ? "label" : "title"}
        as="span"
        tone={tone}
        className={isText ? "break-all" : "tabular-nums"}
      >
        {value}
      </Text>
      {note && (
        <Text role="caption" tone="muted">
          {note}
        </Text>
      )}
    </div>
  );
}

export type Bar = { key: string; label: string; value: number; shown: string };

export function BarList({ bars, empty }: { bars: Bar[]; empty: string }) {
  if (bars.length === 0) {
    return <Text tone="muted">{empty}</Text>;
  }
  const most = Math.max(...bars.map((bar) => bar.value), 0) || 1;
  return (
    <div className="flex flex-col gap-2">
      {bars.map((bar) => (
        <div key={bar.key} className="flex items-center gap-3">
          <Text
            role="caption"
            as="span"
            className="w-36 shrink-0 truncate sm:w-44"
          >
            {bar.label}
          </Text>
          <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-foreground"
              style={{ width: `${(bar.value / most) * 100}%` }}
            />
          </div>
          <Text
            role="label"
            as="span"
            className="w-20 shrink-0 text-right tabular-nums"
          >
            {bar.shown}
          </Text>
        </div>
      ))}
    </div>
  );
}

// Shown across the top of a customer's brand while an admin works in it.
export function ActingBar({
  children,
  back,
}: {
  children: ReactNode;
  back: { href: string; label: string };
}) {
  return (
    <div className="sticky top-0 z-30 bg-foreground">
      <div className="mx-auto flex max-w-md items-center justify-between gap-3 px-5 py-2">
        <Text role="caption" as="span" tone="inverse">
          {children}
        </Text>
        <Link
          href={back.href}
          className="shrink-0 underline underline-offset-4"
        >
          <Text role="caption" as="span" tone="inverse">
            {back.label}
          </Text>
        </Link>
      </div>
    </div>
  );
}
