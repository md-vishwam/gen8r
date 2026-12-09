// Wall-clock time in a named time zone, worked out with the platform's own
// time zone data, so the server and the browser agree on what 9 am means.

type WallTime = { year: number; month: number; day: number; hour: number; minute: number };

// The hour a suggested post goes out, in the owner's time zone.
export const POSTING_HOUR = 9;

export function isTimeZone(zone: string): boolean {
  try {
    new Intl.DateTimeFormat("en", { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}

export function wallTime(at: Date, timeZone: string): WallTime {
  const format = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const part = (type: string) => Number(format.formatToParts(at).find((piece) => piece.type === type)?.value ?? 0);
  return { year: part("year"), month: part("month"), day: part("day"), hour: part("hour"), minute: part("minute") };
}

function asUtc(wall: WallTime): number {
  return Date.UTC(wall.year, wall.month - 1, wall.day, wall.hour, wall.minute);
}

// The moment a wall-clock time in a time zone falls on. The zone's offset is
// read at the guess and checked once more, which settles daylight saving.
export function fromWallTime(wall: WallTime, timeZone: string): Date {
  const guess = asUtc(wall);
  const offsetAt = (at: number) => asUtc(wallTime(new Date(at), timeZone)) - at;
  const first = guess - offsetAt(guess);
  return new Date(guess - offsetAt(first));
}

function dayKey(at: Date, timeZone: string): string {
  const wall = wallTime(at, timeZone);
  return `${wall.year}-${wall.month}-${wall.day}`;
}

// One post a day at the posting hour, from tomorrow, on days nothing else is
// already going out.
export function nextSlots(count: number, taken: Date[], timeZone: string, now: Date): Date[] {
  const busy = new Set(taken.map((at) => dayKey(at, timeZone)));
  const today = wallTime(now, timeZone);
  const slots: Date[] = [];
  for (let ahead = 1; slots.length < count; ahead += 1) {
    const day = new Date(Date.UTC(today.year, today.month - 1, today.day + ahead));
    const slot = fromWallTime({ year: day.getUTCFullYear(), month: day.getUTCMonth() + 1, day: day.getUTCDate(), hour: POSTING_HOUR, minute: 0 }, timeZone);
    if (busy.has(dayKey(slot, timeZone))) continue;
    busy.add(dayKey(slot, timeZone));
    slots.push(slot);
  }
  return slots;
}
