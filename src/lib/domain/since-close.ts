// "Since US close": the move a brokerage app cannot show. Pure functions over hourly prices.
import type { PricePoint } from "../ports";
import { lastCloseBefore, sessionAt } from "../session";
import type { ChartPoint, SinceClose } from "../types";

/** An hourly point stamped up to this long after the bell still counts as the close price. */
const CLOSE_TOLERANCE_MS = 5 * 60_000;

/** Price at the last US close and the move since then. */
export function sinceClose(prices: PricePoint[], now = Date.now()): SinceClose | null {
  if (!prices.length) return null;
  const closeAt = lastCloseBefore(now);
  let ref: PricePoint | null = null;
  for (const p of prices) if (p[0] <= closeAt + CLOSE_TOLERANCE_MS) ref = p;
  if (!ref || !ref[1]) return null;
  const last = prices[prices.length - 1];
  return { closeAt, closePrice: ref[1], lastPrice: last[1], changePct: (last[1] / ref[1] - 1) * 100 };
}

export const tagSessions = (prices: PricePoint[]): ChartPoint[] => prices.map(([t, p]) => ({ t, p, s: sessionAt(t) }));
