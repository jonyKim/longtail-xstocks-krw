import { describe, expect, it } from "vitest";
import { easter, holidaysOf, isEarlyClose, isHoliday } from "@/lib/calendar";

// Published NYSE holiday calendars, used as the oracle for the rules.
const PUBLISHED: Record<number, string[]> = {
  2025: ["2025-01-01", "2025-01-20", "2025-02-17", "2025-04-18", "2025-05-26", "2025-06-19", "2025-07-04", "2025-09-01", "2025-11-27", "2025-12-25"],
  2026: ["2026-01-01", "2026-01-19", "2026-02-16", "2026-04-03", "2026-05-25", "2026-06-19", "2026-07-03", "2026-09-07", "2026-11-26", "2026-12-25"],
  2027: ["2027-01-01", "2027-01-18", "2027-02-15", "2027-03-26", "2027-05-31", "2027-06-18", "2027-07-05", "2027-09-06", "2027-11-25", "2027-12-24"],
};

describe("NYSE calendar", () => {
  for (const [y, days] of Object.entries(PUBLISHED)) {
    it(`matches the published ${y} holidays`, () => expect(holidaysOf(Number(y))).toEqual(days));
  }
  it("does not close the Friday before a Saturday New Year's Day", () => {
    expect(isHoliday("2027-12-31")).toBe(false); // Jan 1 2028 is a Saturday
    expect(holidaysOf(2028)).not.toContain("2028-01-01");
  });
  it("knows the early closes", () => {
    expect(isEarlyClose("2026-11-27")).toBe(true);
    expect(isEarlyClose("2026-12-24")).toBe(true);
    expect(isEarlyClose("2025-07-03")).toBe(true);
    expect(isEarlyClose("2026-07-02")).toBe(false);
    expect(isEarlyClose("2027-12-24")).toBe(false); // the observed Christmas holiday instead
    expect(isEarlyClose("2027-11-26")).toBe(true);
  });
  it("computes Easter", () => {
    expect(easter(2026)).toEqual({ m: 4, d: 5 });
    expect(easter(2027)).toEqual({ m: 3, d: 28 });
    expect(easter(2038)).toEqual({ m: 4, d: 25 });
  });
  it("keeps working far ahead", () => {
    expect(holidaysOf(2040)).toHaveLength(10);
  });
});
