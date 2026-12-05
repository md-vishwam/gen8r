import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronLeft } from "lucide-react";
import { Text } from "./text";

// The page template every screen is built on. It fixes where the title, the
// lead, the main action and the "what happens next" line sit, so a new screen
// decides content only.
type ScreenProps = {
  eyebrow?: string;
  progress?: number;
  title: string;
  lead?: string;
  back?: { href: string; label: string };
  action?: ReactNode;
  next?: string;
  children: ReactNode;
};

export function Screen({ eyebrow, progress, title, lead, back, action, next, children }: ScreenProps) {
  const hasFooter = Boolean(action || next);
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col">
      <header className="flex flex-col gap-4 px-5 pt-5">
        <div className="flex h-8 items-center justify-between">
          {back ? (
            <Link href={back.href} className="-ml-1 flex items-center gap-1 text-muted-foreground">
              <ChevronLeft className="size-4" />
              <Text role="label" as="span" tone="muted">
                {back.label}
              </Text>
            </Link>
          ) : (
            <span className="type-heading font-display text-2xl font-normal">Gen8r</span>
          )}
        </div>
        {progress !== undefined && (
          <div className="h-1 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full rounded-full bg-signal transition-all duration-500" style={{ width: `${Math.round(progress * 100)}%` }} />
          </div>
        )}
      </header>
      <main className={`flex flex-1 flex-col gap-6 px-5 pt-6 ${hasFooter ? "pb-44" : "pb-16"}`}>
        <div className="flex flex-col gap-2">
          {eyebrow && (
            <Text role="eyebrow" tone="signal">
              {eyebrow}
            </Text>
          )}
          <Text role="title" as="h1">
            {title}
          </Text>
          {lead && <Text tone="muted">{lead}</Text>}
        </div>
        {children}
      </main>
      {hasFooter && (
        <footer className="fixed inset-x-0 bottom-0 z-10">
          <div className="mx-auto flex w-full max-w-md flex-col gap-2 border-t bg-background/95 px-5 pt-3 pb-5 backdrop-blur">
            {next && (
              <Text role="caption" tone="muted" align="center">
                {next}
              </Text>
            )}
            {action}
          </div>
        </footer>
      )}
    </div>
  );
}
