"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "cn";
import { Text } from "./text";

export type CalendarDay = { key: string; date: number; inMonth: boolean; isToday: boolean; count: number };

type MonthGridProps = {
  title: string;
  weekdays: readonly string[];
  days: CalendarDay[];
  picked: string | null;
  onPick: (key: string) => void;
  onMove: (step: -1 | 1) => void;
  moveLabels: { back: string; on: string };
};

const MOST_DOTS = 3;

// A month at a glance: a dot for each post going out on a day, up to three.
// Tapping a day narrows the list below to it.
export function MonthGrid({ title, weekdays, days, picked, onPick, onMove, moveLabels }: MonthGridProps) {
  const arrow = "flex size-11 items-center justify-center rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50";
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <button type="button" aria-label={moveLabels.back} className={arrow} onClick={() => onMove(-1)}>
          <ChevronLeft className="size-5" />
        </button>
        <Text role="heading" as="h2">
          {title}
        </Text>
        <button type="button" aria-label={moveLabels.on} className={arrow} onClick={() => onMove(1)}>
          <ChevronRight className="size-5" />
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1">
        {weekdays.map((day) => (
          <span key={day} className="type-caption text-center text-muted-foreground">
            {day}
          </span>
        ))}
        {days.map((day) => (
          <button
            key={day.key}
            type="button"
            aria-pressed={day.key === picked}
            aria-label={`${day.date}${day.count ? `, ${day.count}` : ""}`}
            onClick={() => onPick(day.key)}
            className={cn(
              "flex aspect-square flex-col items-center justify-center gap-1 rounded-thumb outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
              day.inMonth ? "text-foreground" : "text-muted-foreground/50",
              day.key === picked ? "bg-primary text-primary-foreground" : day.isToday ? "bg-muted" : "",
            )}
          >
            <span className={cn("type-label", day.isToday && "underline underline-offset-4")}>{day.date}</span>
            <span className="flex h-1.5 gap-0.5">
              {Array.from({ length: Math.min(day.count, MOST_DOTS) }, (_, index) => (
                <span key={index} className={cn("size-1.5 rounded-full", day.key === picked ? "bg-primary-foreground" : "bg-signal")} />
              ))}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

// One post on the calendar: a small picture, what it is and when.
export function DayEntry({ imageUrl, title, meta, onOpen }: { imageUrl: string | null; title: string; meta: string; onOpen: () => void }) {
  return (
    <button type="button" onClick={onOpen} className="flex min-h-16 w-full items-center gap-3 rounded-panel bg-muted p-2 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
      <span className="size-14 shrink-0 overflow-hidden rounded-thumb bg-card">{imageUrl && <img src={imageUrl} alt="" className="size-full object-cover" />}</span>
      <span className="flex min-w-0 flex-col">
        <span className="type-label truncate">{title}</span>
        <span className="type-caption text-muted-foreground">{meta}</span>
      </span>
    </button>
  );
}
