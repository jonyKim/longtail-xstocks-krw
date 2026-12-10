import { describe, expect, it } from "vitest";
import { sinceClose, tagSessions } from "@/lib/domain/since-close";
import type { PricePoint } from "@/lib/ports";

const at = (iso: string) => Date.parse(iso);
const now = at("2026-12-10T02:00:00Z"); // Wednesday evening in New York, after the bell
const close = at("2026-12-09T21:00:00Z");

describe("sinceClose", () => {
  it("returns null without prices", () => {
    expect(sinceClose([], now)).toBeNull();
  });
  it("uses the last point at or before the close as the reference", () => {
    const prices: PricePoint[] = [
      [close - 3_600_000, 99],
      [close, 100],
      [close + 3_600_000, 101],
      [close + 7_200_000, 102],
    ];
    expect(sinceClose(prices, now)).toEqual({ closeAt: close, closePrice: 100, lastPrice: 102, changePct: expect.closeTo(2, 6) });
  });
  it("returns null when every point is after the close", () => {
    expect(sinceClose([[close + 3_600_000, 101]], now)).toBeNull();
  });
});

describe("tagSessions", () => {
  it("labels each point with its market session", () => {
    expect(tagSessions([[at("2026-12-09T15:00:00Z"), 1], [now, 2]]).map((p) => p.s)).toEqual(["open", "weeknight"]);
  });
});
