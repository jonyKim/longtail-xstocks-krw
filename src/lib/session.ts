// US market session logic (NYSE regular hours, 9:30-16:00 America/New_York).
// Shared by server and client.
export const NYSE_HOLIDAYS = [
  "2026-01-01", "2026-01-19", "2026-02-16", "2026-04-03", "2026-05-25", "2026-06-19",
  "2026-07-03", "2026-09-07", "2026-11-26", "2026-12-25", "2027-01-01", "2027-01-18",
];
export const NYSE_EARLY_CLOSE = ["2026-11-27", "2026-12-24"];

type NyParts = { date: string; weekday: number; minutes: number };

function nyParts(t: number): NyParts {
  const f = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23", weekday: "short",
  });
  const p = Object.fromEntries(f.formatToParts(new Date(t)).map((x) => [x.type, x.value]));
  const wd = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(p.weekday);
  return { date: `${p.year}-${p.month}-${p.day}`, weekday: wd, minutes: Number(p.hour) * 60 + Number(p.minute) };
}

const isTradingDay = (p: NyParts) => p.weekday >= 1 && p.weekday <= 5 && !NYSE_HOLIDAYS.includes(p.date);
const closeMinutes = (p: NyParts) => (NYSE_EARLY_CLOSE.includes(p.date) ? 13 * 60 : 16 * 60);
const OPEN = 9 * 60 + 30;

export type SessionKind = "open" | "weeknight" | "weekend";

export function sessionAt(t: number): SessionKind {
  const p = nyParts(t);
  if (!isTradingDay(p)) return "weekend";
  return p.minutes >= OPEN && p.minutes < closeMinutes(p) ? "open" : "weeknight";
}

/** Steps minute by minute (coarsely) to find the next open/close boundary. */
function nextChange(t: number): number {
  const now = sessionAt(t) === "open";
  const x = t - (t % 60000) + 60000;
  // coarse search in 15-minute steps, then refine
  for (let i = 0; i < 4 * 24 * 8; i++) {
    const y = x + i * 15 * 60000;
    if ((sessionAt(y) === "open") !== now) {
      let lo = y - 15 * 60000;
      while ((sessionAt(lo) === "open") === now) lo += 60000;
      return lo;
    }
  }
  return x;
}

/** Timestamp (ms) of the most recent regular-session close at or before t. */
export function lastCloseBefore(t: number): number {
  let x = t - (t % 60000);
  if (sessionAt(x) === "open") {
    // walk back to the open, then keep walking to the previous close
    while (sessionAt(x) === "open") x -= 15 * 60000;
  }
  // walk back until we hit an open minute; the minute after it is the close
  for (let i = 0; i < 4 * 24 * 10; i++) {
    const y = x - i * 15 * 60000;
    if (sessionAt(y) === "open") {
      let c = y;
      while (sessionAt(c) === "open") c += 60000;
      return c;
    }
  }
  return x;
}

export function marketStatus(t = Date.now()) {
  const kind = sessionAt(t);
  return { kind, nextChangeAt: nextChange(t), lastCloseAt: lastCloseBefore(t) };
}
