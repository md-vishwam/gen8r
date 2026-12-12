import type { ReactNode } from "react";
import { Check, X } from "lucide-react";
import { cn } from "cn";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "./states";
import { Text } from "./text";

// Customer content is always shown at the shape it publishes in: 4 by 5, or
// 9 by 16 for a story.
export function PieceImage({ src, alt, pendingLabel, className, tall = false }: { src: string | null; alt: string; pendingLabel: string; className?: string; tall?: boolean }) {
  const shape = tall ? "aspect-[9/16]" : "aspect-[4/5]";
  if (!src) {
    return (
      <div className={cn("relative w-full overflow-hidden rounded-picture", shape, className)}>
        <Skeleton className="absolute inset-0 rounded-picture" />
        <div className="absolute inset-0 flex items-center justify-center">
          <Text role="label" tone="muted">
            {pendingLabel}
          </Text>
        </div>
      </div>
    );
  }
  return <img src={src} alt={alt} className={cn("w-full rounded-picture bg-muted object-cover", shape, className)} />;
}

// A reel plays at the shape it publishes in, 9 by 16, and starts silent. The
// #t fragment makes phones show the first frame instead of a blank box.
export function PieceVideo({ src, label }: { src: string; label: string }) {
  return <video src={`${src}#t=0.1`} aria-label={label} controls playsInline muted loop preload="metadata" className="aspect-[9/16] w-full rounded-picture bg-muted object-cover" />;
}

// A video still being made: its first frame, dimmed, with what is happening.
export function VideoBeingMade({ src, label }: { src: string | null; label: string }) {
  return (
    <div className="relative aspect-[4/5] w-full overflow-hidden rounded-picture bg-muted">
      {src && <img src={src} alt="" className="absolute inset-0 size-full object-cover opacity-35" />}
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
        <Spinner className="size-7" />
        <Text role="label">{label}</Text>
      </div>
    </div>
  );
}

export function Slide({ children }: { children: ReactNode }) {
  return <div className="w-[82%] shrink-0 snap-center">{children}</div>;
}

type PieceCardProps = {
  // Lets a screen send someone straight back to this post.
  id?: string; kind: string; status?: string; statusTone?: "muted" | "positive" | "caution" | "danger" | "signal"; media: ReactNode; caption?: string; hashtags?: string[]; children?: ReactNode };

export function PieceCard({ id, kind, status, statusTone = "muted", media, caption, hashtags = [], children }: PieceCardProps) {
  return (
    <article id={id} className="flex scroll-mt-24 flex-col gap-3">
      {media}
      <div className="flex flex-col">
        <Text role="heading" as="h2">
          {kind}
        </Text>
        {status && (
          <Text role="caption" tone={statusTone}>
            {status}
          </Text>
        )}
      </div>
      {caption && (
        <Text role="body" tone="muted" clamp={3}>
          {caption}
        </Text>
      )}
      {hashtags.length > 0 && (
        <Text role="caption" tone="signal" clamp={2}>
          {hashtags.map((tag) => `#${tag}`).join(" ")}
        </Text>
      )}
      {children}
    </article>
  );
}

export function PhotoTile({ src, alt, verdict, reason }: { src: string; alt: string; verdict: "checking" | "usable" | "rejected"; reason?: string | null }) {
  return (
    <figure className="flex flex-col gap-1">
      <div className="relative aspect-square overflow-hidden rounded-thumb bg-muted">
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

// A library photo the customer can choose. The ring and the tick together
// say chosen, so it reads without relying on colour.
export function PhotoPick({ src, label, picked, onPick }: { src: string; label: string; picked: boolean; onPick: () => void }) {
  return (
    <button type="button" aria-pressed={picked} aria-label={label} onClick={onPick} className={cn("relative aspect-square rounded-thumb bg-muted outline-none ring-offset-2 ring-offset-background focus-visible:ring-3 focus-visible:ring-ring/50", picked && "ring-3 ring-foreground")}>
      <img src={src} alt="" className="size-full rounded-thumb object-cover" />
      {picked && (
        <span className="absolute top-1.5 right-1.5 flex size-6 items-center justify-center rounded-full bg-positive text-primary-foreground">
          <Check className="size-4" />
        </span>
      )}
    </button>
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
export function LookPreview({ photoUrl, overlaySvg, alt, tall = false }: { photoUrl: string; overlaySvg: string; alt: string; tall?: boolean }) {
  return (
    <div className={cn("relative w-full overflow-hidden rounded-picture bg-muted", tall ? "aspect-[9/16]" : "aspect-[4/5]")}>
      <img src={photoUrl} alt={alt} className="absolute inset-0 size-full object-cover" />
      <div className="absolute inset-0 [&>svg]:size-full" dangerouslySetInnerHTML={{ __html: overlaySvg }} />
    </div>
  );
}

export function PickTile({ picked, label, onPick, children }: { picked: boolean; label: string; onPick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-pressed={picked} aria-label={label} onClick={onPick} className={cn("flex flex-col gap-2 rounded-card p-1.5 text-left outline-none transition-shadow focus-visible:ring-3 focus-visible:ring-ring/50", picked ? "ring-3 ring-foreground" : "ring-1 ring-transparent")}>
      {children}
    </button>
  );
}
