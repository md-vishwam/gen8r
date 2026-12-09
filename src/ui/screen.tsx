import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronLeft } from "lucide-react";
import { Text } from "./text";

// The page template every screen is built on. It fixes where the title, the
// lead, the main action and the "what happens next" line sit, so a new screen
// decides content only.
type ScreenProps = {
  context?: string;
  progress?: number;
  title: string;
  home?: boolean;
  lead?: string;
  back?: { href: string; label: string };
  // A way out to the rest of the app, at the top right.
  menu?: ReactNode;
  action?: ReactNode;
  next?: string;
  children?: ReactNode;
};

export function Screen({ context, progress, title, home = false, lead, back, menu, action, next, children }: ScreenProps) {
  const hasFooter = Boolean(action || next);
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col">
      <header className="flex flex-col gap-3 px-5 pt-3">
        <div className="flex h-11 items-center justify-between">
          {back ? (
            <Link href={back.href} className="-ml-2.5 flex h-11 items-center gap-1 px-2.5">
              <ChevronLeft className="size-5" />
              <Text role="label" as="span">
                {back.label}
              </Text>
            </Link>
          ) : (
            <span className="type-wordmark flex items-center gap-0.5">
              gen<span className="type-wordmark-eight">8</span>r
            </span>
          )}
          {context && (
            <Text role="label" as="span" tone="muted">
              {context}
            </Text>
          )}
          {menu}
        </div>
        {progress !== undefined && (
          <div className="h-1 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full rounded-full bg-foreground transition-all duration-500" style={{ width: `${Math.round(progress * 100)}%` }} />
          </div>
        )}
      </header>
      <main className={`flex flex-1 flex-col gap-5 px-5 pt-5 ${hasFooter ? "pb-44" : "pb-16"}`}>
        <div className="flex flex-col gap-2">
          <Text role={home ? "display" : "title"} as="h1">
            {title}
          </Text>
          {lead && <Text tone="muted">{lead}</Text>}
        </div>
        {children}
      </main>
      {hasFooter && (
        <footer className="fixed inset-x-0 bottom-0 z-10">
          <div className="mx-auto flex w-full max-w-md flex-col gap-3 bg-background px-5 pt-3 pb-5">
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
