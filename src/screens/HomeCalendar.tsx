"use client";

import { useState } from "react";
import { words } from "@/copy/words";
import type { Piece } from "@/core/contracts";
import { type CalendarDay, DayEntry, MonthGrid, Stack, Text } from "@/ui";

type Entry = { piece: Piece; at: Date };

// Days are the owner's own, so keys and grids use the device's calendar.
function dayKey(at: Date): string {
  return `${at.getFullYear()}-${at.getMonth() + 1}-${at.getDate()}`;
}

// A post is on the calendar when it went out, or when it is set to go out.
function whenOf(piece: Piece): Date | null {
  if (piece.status === "published") {
    const live = piece.deliveries.find((delivery) => delivery.status === "confirmed");
    return new Date(live?.createdAt ?? piece.updatedAt);
  }
  if ((piece.status === "approved" || piece.status === "publishing") && piece.goesOutAt) return new Date(piece.goesOutAt);
  return null;
}

// Whole weeks, Monday first, covering the month.
function monthDays(year: number, month: number, counts: Map<string, number>, today: Date): CalendarDay[] {
  const lead = (new Date(year, month, 1).getDay() + 6) % 7;
  const length = new Date(year, month + 1, 0).getDate();
  return Array.from({ length: Math.ceil((lead + length) / 7) * 7 }, (_, index) => {
    const day = new Date(year, month, 1 - lead + index);
    const key = dayKey(day);
    return { key, date: day.getDate(), inMonth: day.getMonth() === month, isToday: key === dayKey(today), count: counts.get(key) ?? 0 };
  });
}

function titleOf(piece: Piece): string {
  const look = piece.looks.find((candidate) => candidate.id === piece.pickedLookId) ?? piece.looks[0];
  return look?.spec.headline || piece.thought || piece.caption;
}

function metaOf(entry: Entry): string {
  const copy = words.home.calendar;
  const time = entry.at.toLocaleTimeString("en-AU", { hour: "numeric", minute: "2-digit" });
  const state = entry.piece.status === "published" ? copy.posted : entry.piece.status === "publishing" ? copy.going : copy.goesOut;
  return `${words.kinds[entry.piece.kind]} · ${time} · ${state}`;
}

// Everything going out, and everything that went out, by day. A tap on a post
// opens it where it can be changed.
export function CalendarView({ pieces, onOpen }: { pieces: Piece[]; onOpen: (piece: Piece) => void }) {
  const copy = words.home.calendar;
  const today = new Date();
  const [shown, setShown] = useState({ year: today.getFullYear(), month: today.getMonth() });
  const [picked, setPicked] = useState<string | null>(null);
  const entries = pieces.flatMap((piece) => {
    const at = whenOf(piece);
    return at ? [{ piece, at }] : [];
  });
  entries.sort((a, b) => a.at.getTime() - b.at.getTime());
  const counts = new Map<string, number>();
  for (const entry of entries) counts.set(dayKey(entry.at), (counts.get(dayKey(entry.at)) ?? 0) + 1);
  const inMonth = entries.filter((entry) => entry.at.getFullYear() === shown.year && entry.at.getMonth() === shown.month);
  const listed = picked ? entries.filter((entry) => dayKey(entry.at) === picked) : inMonth;
  const days = [...new Set(listed.map((entry) => dayKey(entry.at)))];

  function move(step: -1 | 1) {
    const next = new Date(shown.year, shown.month + step, 1);
    setShown({ year: next.getFullYear(), month: next.getMonth() });
    setPicked(null);
  }

  return (
    <Stack gap="lg">
      <MonthGrid
        title={new Date(shown.year, shown.month, 1).toLocaleDateString("en-AU", { month: "long", year: "numeric" })}
        weekdays={copy.weekdays}
        days={monthDays(shown.year, shown.month, counts, today)}
        picked={picked}
        onPick={(key) => setPicked(picked === key ? null : key)}
        onMove={move}
        moveLabels={{ back: copy.back, on: copy.on }}
      />
      {days.length === 0 && <Text tone="muted">{picked ? copy.nothingThatDay : copy.nothingThisMonth}</Text>}
      {days.map((key) => {
        const dayEntries = listed.filter((entry) => dayKey(entry.at) === key);
        return (
          <Stack key={key} gap="sm">
            <Text role="label">{dayEntries[0].at.toLocaleDateString("en-AU", { weekday: "long", day: "numeric", month: "long" })}</Text>
            {dayEntries.map((entry) => (
              <DayEntry key={entry.piece.id} imageUrl={entry.piece.imageUrl} title={titleOf(entry.piece)} meta={metaOf(entry)} onOpen={() => onOpen(entry.piece)} />
            ))}
          </Stack>
        );
      })}
    </Stack>
  );
}
