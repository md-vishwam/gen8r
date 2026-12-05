import type { ReactNode } from "react";
import { Check, X } from "lucide-react";
import { cn } from "cn";
import { Skeleton } from "@/components/ui/skeleton";
import { Text } from "./text";

// Customer content is always shown at the shape it publishes in, 4 by 5.
export function PieceImage({ src, alt, pendingLabel, className }: { src: string | null; alt: string; pendingLabel: string; className?: string }) {
  if (!src) {
    return (
      <div className={cn("relative aspect-[4/5] w-full overflow-hidden rounded-2xl", className)}>
        <Skeleton className="absolute inset-0 rounded-2xl" />
        <div className="absolute inset-0 flex items-center justify-center">
          <Text role="label" tone="muted">
            {pendingLabel}
          </Text>
        </div>
      </div>
    );
  }
  return <img src={src} alt={alt} className={cn("aspect-[4/5] w-full rounded-2xl bg-muted object-cover", className)} />;
}

export function SlideStrip({ children }: { children: ReactNode }) {
  return <div className="-mx-5 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">{children}</div>;
}

export function Slide({ children }: { children: ReactNode }) {
  return <div className="w-[82%] shrink-0 snap-center">{children}</div>;
}

type PieceCardProps = { kind: string; status?: string; statusTone?: "muted" | "positive" | "caution" | "danger" | "signal"; media: ReactNode; caption?: string; children?: ReactNode };

export function PieceCard({ kind, status, statusTone = "muted", media, caption, children }: PieceCardProps) {
  return (
    <article className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <Text role="eyebrow">{kind}</Text>
        {status && (
          <Text role="caption" tone={statusTone}>
            {status}
          </Text>
        )}
      </div>
      {media}
      {caption && (
        <Text role="label" tone="muted" clamp={3} className="font-normal">
          {caption}
        </Text>
      )}
      {children}
    </article>
  );
}

export function PhotoTile({ src, alt, verdict, reason }: { src: string; alt: string; verdict: "checking" | "usable" | "rejected"; reason?: string | null }) {
  return (
    <figure className="flex flex-col gap-1">
      <div className="relative aspect-square overflow-hidden rounded-xl bg-muted">
        <img src={src} alt={alt} className={cn("size-full object-cover", verdict === "rejected" && "opacity-40")} />
        {verdict !== "checking" && (
          <span className={cn("absolute top-1.5 right-1.5 flex size-6 items-center justify-center rounded-full text-primary-foreground", verdict === "usable" ? "bg-positive" : "bg-destructive")}>
            {verdict === "usable" ? <Check className="size-4" /> : <X className="size-4" />}
          </span>
        )}
        {verdict === "checking" && <span className="absolute inset-0 animate-pulse bg-card/50" />}
      </div>
      {reason && (
        <Text role="caption" tone="danger" as="figcaption">
          {reason}
        </Text>
      )}
    </figure>
  );
}

export function Tick({ done, children }: { done: boolean; children: ReactNode }) {
  return (
    <li className="flex items-center gap-3">
      <span className={cn("flex size-6 shrink-0 items-center justify-center rounded-full", done ? "bg-positive text-primary-foreground" : "bg-muted")}>
        {done && <Check className="size-4" />}
      </span>
      <Text role="label" tone={done ? "default" : "muted"} as="span">
        {children}
      </Text>
    </li>
  );
}

// The live preview: the photo with the look drawn over it by the same code
// the renderer uses, so an edit shows without a server round trip.
export function LookPreview({ photoUrl, overlaySvg, alt }: { photoUrl: string; overlaySvg: string; alt: string }) {
  return (
    <div className="relative aspect-[4/5] w-full overflow-hidden rounded-2xl bg-muted">
      <img src={photoUrl} alt={alt} className="absolute inset-0 size-full object-cover" />
      <div className="absolute inset-0 [&>svg]:size-full" dangerouslySetInnerHTML={{ __html: overlaySvg }} />
    </div>
  );
}

export function PickTile({ picked, label, onPick, children }: { picked: boolean; label: string; onPick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-pressed={picked} aria-label={label} onClick={onPick} className={cn("flex flex-col gap-2 rounded-3xl p-1.5 text-left outline-none transition-shadow focus-visible:ring-3 focus-visible:ring-ring/50", picked ? "ring-2 ring-signal" : "ring-1 ring-transparent")}>
      {children}
    </button>
  );
}
