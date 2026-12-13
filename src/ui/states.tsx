import type { ReactNode } from "react";
import { CircleAlert, CircleCheck, Info, LoaderCircle } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Text } from "./text";

// Every screen has a loading, an error and an empty state. These are the only
// versions of them.
export function LoadingState({ label }: { label: string }) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-4 px-5 pt-20" aria-busy="true" aria-label={label}>
      <Skeleton className="h-9 w-3/4" />
      <Skeleton className="h-5 w-full" />
      <Skeleton className="aspect-[4/5] w-full rounded-picture" />
    </div>
  );
}

export function ErrorState({ title, body, retryLabel, onRetry }: { title: string; body: string; retryLabel?: string; onRetry?: () => void }) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center gap-4 px-8 text-center">
      <CircleAlert className="size-8 text-destructive" />
      <Text role="heading">{title}</Text>
      <Text tone="muted" align="center">
        {body}
      </Text>
      {onRetry && retryLabel ? (
        <Button size="touch-inline" variant="outline" onClick={onRetry}>
          {retryLabel}
        </Button>
      ) : null}
    </div>
  );
}

const NOTICE = {
  info: { box: "bg-signal-soft", icon: Info, color: "text-signal" },
  caution: { box: "bg-caution/10", icon: CircleAlert, color: "text-caution" },
  positive: { box: "bg-positive/10", icon: CircleCheck, color: "text-positive" },
  danger: { box: "bg-destructive/10", icon: CircleAlert, color: "text-destructive" },
} as const;

export function Notice({ tone = "info", children, action }: { tone?: keyof typeof NOTICE; children: ReactNode; action?: ReactNode }) {
  const style = NOTICE[tone];
  const Icon = style.icon;
  return (
    <div className={cn("flex items-start gap-3 rounded-panel p-4", style.box)}>
      <Icon className={cn("mt-0.5 size-5 shrink-0", style.color)} />
      <div className="flex flex-1 flex-col gap-2">
        <Text role="label">{children}</Text>
        {action}
      </div>
    </div>
  );
}

export function Spinner({ className }: { className?: string }) {
  return <LoaderCircle className={cn("size-5 animate-spin text-signal", className)} />;
}
