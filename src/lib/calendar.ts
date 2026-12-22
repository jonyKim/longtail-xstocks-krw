// NYSE / Nasdaq trading calendar computed from the published rules, so it does not run out.
// Source of the rules: NYSE Rule 7.2 (holidays) and the exchanges' holiday notices.
// One-off closures (national days of mourning, emergencies) go in SPECIAL_CLOSURES / SPECIAL_EARLY_CLOSES.

/** Unscheduled full-day closures, "YYYY-MM-DD" in New York. */
export const SPECIAL_CLOSURES: readonly string[] = [];
/** Unscheduled early closes (13:00 New York). */
export const SPECIAL_EARLY_CLOSES: readonly string[] = [];

const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;
/** Day of week (0 = Sunday) of a calendar date; UTC so the host time zone never matters. */
const dow = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d)).getUTCDay();

/** The n-th given weekday of a month (n = -1 for the last). */
function nthWeekday(y: number, m: number, weekday: number, n: number): string {
  if (n > 0) {
    const first = dow(y, m, 1);
    return ymd(y, m, 1 + ((weekday - first + 7) % 7) + (n - 1) * 7);
  }
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return ymd(y, m, last - ((dow(y, m, last) - weekday + 7) % 7));
}

/** Gregorian Easter Sunday (anonymous Gregorian algorithm). */
export function easter(y: number): { m: number; d: number } {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  return { m: month, d: ((h + l - 7 * m + 114) % 31) + 1 };
}

/** A fixed-date holiday moved off the weekend: Saturday to Friday, Sunday to Monday. */
function observed(y: number, m: number, d: number): string {
  const wd = dow(y, m, d);
  const t = Date.UTC(y, m - 1, d) + (wd === 6 ? -1 : wd === 0 ? 1 : 0) * 86_400_000;
  const x = new Date(t);
  return ymd(x.getUTCFullYear(), x.getUTCMonth() + 1, x.getUTCDate());
}

const cache = new Map<number, { holidays: Set<string>; early: Set<string> }>();

function year(y: number) {
  let v = cache.get(y);
  if (v) return v;
  const e = easter(y);
  const goodFriday = new Date(Date.UTC(y, e.m - 1, e.d) - 2 * 86_400_000);
  const holidays = [
    // New Year's Day; when it falls on a Saturday the exchange does not close the Friday before (Rule 7.2).
    dow(y, 1, 1) === 6 ? null : observed(y, 1, 1),
    nthWeekday(y, 1, 1, 3), // Martin Luther King Jr. Day
    nthWeekday(y, 2, 1, 3), // Washington's Birthday
    ymd(y, goodFriday.getUTCMonth() + 1, goodFriday.getUTCDate()), // Good Friday
    nthWeekday(y, 5, 1, -1), // Memorial Day
    y >= 2022 ? observed(y, 6, 19) : null, // Juneteenth
    observed(y, 7, 4), // Independence Day
    nthWeekday(y, 9, 1, 1), // Labor Day
    nthWeekday(y, 11, 4, 4), // Thanksgiving
    observed(y, 12, 25), // Christmas
  ].filter((x): x is string => x !== null);

  const thanksgiving = Number(nthWeekday(y, 11, 4, 4).slice(8));
  const early = [ymd(y, 11, thanksgiving + 1)]; // day after Thanksgiving
  // July 3 and December 24 close early when they fall Monday to Thursday (on a Friday they are the observed holiday).
  for (const [m, d] of [[7, 3], [12, 24]] as const) if (dow(y, m, d) >= 1 && dow(y, m, d) <= 4) early.push(ymd(y, m, d));

  v = { holidays: new Set([...holidays, ...SPECIAL_CLOSURES.filter((s) => s.startsWith(`${y}-`))]), early: new Set([...early, ...SPECIAL_EARLY_CLOSES]) };
  cache.set(y, v);
  return v;
}

/** True when US exchanges are closed all day on this New York date ("YYYY-MM-DD"). */
export const isHoliday = (date: string) => year(Number(date.slice(0, 4))).holidays.has(date);
/** True when the regular session ends at 13:00 New York on this date. */
export const isEarlyClose = (date: string) => year(Number(date.slice(0, 4))).early.has(date);
/** Every full-day closure of a year, sorted. */
export const holidaysOf = (y: number) => [...year(y).holidays].sort();
