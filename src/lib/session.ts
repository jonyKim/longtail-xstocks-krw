// US market session logic (NYSE regular hours, 9:30-16:00 America/New_York).
// Shared by server and client.
export const NYSE_HOLIDAYS = [
  "2026-01-01", "2026-01-19", "2026-02-16", "2026-04-03", "2026-05-25", "2026-06-19",
  "2026-07-03", "2026-09-07", "2026-11-26", "2026-12-25", "2027-01-01", "2027-01-18",
];
export const NYSE_EARLY_CLOSE = ["2026-11-27", "2026-12-24"];

type NyParts = { date: string; weekday: number; minutes: number };

// Built once: constructing a formatter is the expensive part and this runs hundreds of times per chart.
const NY_FORMAT = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", hourCycle: "h23", weekday: "short",
});
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function nyParts(t: number): NyParts {
  const p = Object.fromEntries(NY_FORMAT.formatToParts(new Date(t)).map((x) => [x.type, x.value]));
  const wd = WEEKDAYS.indexOf(p.weekday);
  return { date: `${p.year}-${p.month}-${p.day}`, weekday: wd, minutes: Number(p.hour) * 60 + Number(p.minute) };
}

const MINUTE_MS = 60_000;
const STEP_MS = 15 * MINUTE_MS;
const OPEN = 9 * 60 + 30;
const CLOSE = 16 * 60;
const EARLY_CLOSE = 13 * 60;
/** The calendar above is maintained by hand. After this date the holiday list is no longer complete. */
export const CALENDAR_VALID_UNTIL = "2027-01-18";

const isTradingDay = (p: NyParts) => p.weekday >= 1 && p.weekday <= 5 && !NYSE_HOLIDAYS.includes(p.date);
const closeMinutes = (p: NyParts) => (NYSE_EARLY_CLOSE.includes(p.date) ? EARLY_CLOSE : CLOSE);

export type SessionKind = "open" | "weeknight" | "weekend";

export function sessionAt(t: number): SessionKind {
  const p = nyParts(t);
  if (!isTradingDay(p)) return "weekend";
  return p.minutes >= OPEN && p.minutes < closeMinutes(p) ? "open" : "weeknight";
}

/** Steps minute by minute (coarsely) to find the next open/close boundary. */
function nextChange(t: number): number {
  const now = sessionAt(t) === "open";
  const x = t - (t % MINUTE_MS) + MINUTE_MS;
  // coarse search in 15-minute steps, then refine
  for (let i = 0; i < 4 * 24 * 8; i++) {
    const y = x + i * STEP_MS;
    if ((sessionAt(y) === "open") !== now) {
      let lo = y - STEP_MS;
      while ((sessionAt(lo) === "open") === now) lo += MINUTE_MS;
      return lo;
    }
  }
  return x;
}

/** Timestamp (ms) of the most recent regular-session close at or before t. */
export function lastCloseBefore(t: number): number {
  let x = t - (t % MINUTE_MS);
  if (sessionAt(x) === "open") {
    // walk back to the open, then keep walking to the previous close
    while (sessionAt(x) === "open") x -= STEP_MS;
  }
  // walk back until we hit an open minute; the minute after it is the close
  for (let i = 0; i < 4 * 24 * 10; i++) {
    const y = x - i * STEP_MS;
    if (sessionAt(y) === "open") {
      let c = y;
      while (sessionAt(c) === "open") c += MINUTE_MS;
      return c;
    }
  }
  return x;
}

export function marketStatus(t = Date.now()) {
  const kind = sessionAt(t);
  return { kind, nextChangeAt: nextChange(t), lastCloseAt: lastCloseBefore(t) };
}
