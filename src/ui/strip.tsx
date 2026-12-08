"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { Children, type ReactNode, useRef, useState } from "react";
import { cn } from "cn";

// Slides to swipe. Dots say how many there are and which one shows; arrows
// appear only with a mouse, since a laptop gives no hint that it can swipe.
type StripLabels = { previous: string; next: string; position: (index: number, count: number) => string };

export function SlideStrip({ children, labels }: { children: ReactNode; labels: StripLabels }) {
  const strip = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState(0);
  const count = Children.count(children);

  function slides(): HTMLElement[] {
    return strip.current ? (Array.from(strip.current.children) as HTMLElement[]) : [];
  }

  function track() {
    const element = strip.current;
    if (!element) return;
    const middle = element.scrollLeft + element.clientWidth / 2;
    const distances = slides().map((slide) => Math.abs(slide.offsetLeft + slide.offsetWidth / 2 - middle));
    setCurrent(distances.indexOf(Math.min(...distances)));
  }

  function go(to: number) {
    const slide = slides()[to];
    const element = strip.current;
    if (slide && element) element.scrollTo({ left: slide.offsetLeft - (element.clientWidth - slide.offsetWidth) / 2, behavior: "smooth" });
  }

  const arrow = "absolute top-1/2 hidden size-10 -translate-y-1/2 items-center justify-center rounded-full bg-background/85 text-foreground shadow-sm pointer-fine:flex disabled:opacity-0";
  return (
    <div className="flex flex-col gap-2">
      <div className="relative">
        <div ref={strip} onScroll={track} className="-mx-5 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">
          {children}
        </div>
        {count > 1 && (
          <>
            <button type="button" aria-label={labels.previous} disabled={current === 0} onClick={() => go(current - 1)} className={cn(arrow, "left-1")}>
              <ChevronLeft className="size-5" />
            </button>
            <button type="button" aria-label={labels.next} disabled={current === count - 1} onClick={() => go(current + 1)} className={cn(arrow, "right-1")}>
              <ChevronRight className="size-5" />
            </button>
          </>
        )}
      </div>
      {count > 1 && (
        <div className="flex justify-center gap-1.5" aria-label={labels.position(current + 1, count)} role="img">
          {Array.from({ length: count }, (_, index) => (
            <span key={index} className={cn("h-1.5 rounded-full transition-all", index === current ? "w-4 bg-foreground" : "w-1.5 bg-muted-foreground/40")} />
          ))}
        </div>
      )}
    </div>
  );
}
