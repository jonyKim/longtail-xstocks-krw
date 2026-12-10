import { describe, expect, it } from "vitest";
import { closedReason, lastCloseBefore, marketStatus, sessionAt, windowAt } from "@/lib/session";

const at = (iso: string) => Date.parse(iso);

describe("sessionAt (NYSE regular hours in New York time)", () => {
  it("is open during a normal weekday session", () => {
    expect(sessionAt(at("2026-12-09T15:00:00Z"))).toBe("open"); // Wed 10:00 EST
  });
  it("opens at 9:30 and closes at 16:00", () => {
    expect(sessionAt(at("2026-12-09T14:29:00Z"))).toBe("weeknight");
    expect(sessionAt(at("2026-12-09T14:30:00Z"))).toBe("open");
    expect(sessionAt(at("2026-12-09T20:59:00Z"))).toBe("open");
    expect(sessionAt(at("2026-12-09T21:00:00Z"))).toBe("weeknight");
  });
  it("follows daylight saving time", () => {
    expect(sessionAt(at("2026-07-08T13:30:00Z"))).toBe("open"); // 9:30 EDT
    expect(sessionAt(at("2026-07-08T20:00:00Z"))).toBe("weeknight"); // 16:00 EDT
  });
  it("treats weekends and holidays as closed days", () => {
    expect(sessionAt(at("2026-12-12T16:00:00Z"))).toBe("weekend"); // Saturday
    expect(sessionAt(at("2026-12-25T16:00:00Z"))).toBe("weekend"); // Christmas, a Friday
  });
  it("closes at 13:00 on early-close days", () => {
    expect(sessionAt(at("2026-12-24T17:59:00Z"))).toBe("open");
    expect(sessionAt(at("2026-12-24T18:00:00Z"))).toBe("weeknight");
  });
});

describe("lastCloseBefore", () => {
  it("is the same day's bell on a weekday evening", () => {
    expect(lastCloseBefore(at("2026-12-10T02:00:00Z"))).toBe(at("2026-12-09T21:00:00Z"));
  });
  it("is the previous day's bell while the market is open", () => {
    expect(lastCloseBefore(at("2026-12-09T15:00:00Z"))).toBe(at("2026-12-08T21:00:00Z"));
  });
  it("skips the weekend back to Friday", () => {
    expect(lastCloseBefore(at("2026-12-13T12:00:00Z"))).toBe(at("2026-12-11T21:00:00Z"));
  });
});

describe("marketStatus", () => {
  it("counts down to the next open across a weekend", () => {
    const s = marketStatus(at("2026-12-12T16:00:00Z"));
    expect(s.kind).toBe("weekend");
    expect(s.nextChangeAt).toBe(at("2026-12-14T14:30:00Z"));
  });
  it("counts down to the close while open", () => {
    expect(marketStatus(at("2026-12-09T15:00:00Z")).nextChangeAt).toBe(at("2026-12-09T21:00:00Z"));
  });
});

describe("windowAt (23-hour trading since Dec 7, 2026 KST)", () => {
  it("is regular during 9:30-16:00 New York", () => {
    expect(windowAt(at("2026-12-09T15:00:00Z"))).toBe("regular");
  });
  it("is extended in pre-market, after-hours and overnight", () => {
    expect(windowAt(at("2026-12-09T12:00:00Z"))).toBe("extended"); // Wed 7:00 EST
    expect(windowAt(at("2026-12-09T23:00:00Z"))).toBe("extended"); // Wed 18:00 EST
    expect(windowAt(at("2026-12-10T03:00:00Z"))).toBe("extended"); // Wed 22:00 EST = Thu 12:00 KST
  });
  it("has a daily break 20:00-21:00 New York (10:00-11:00 KST)", () => {
    expect(windowAt(at("2026-12-10T01:30:00Z"))).toBe("break"); // Wed 20:30 EST
    expect(windowAt(at("2026-12-10T02:00:00Z"))).toBe("extended"); // Wed 21:00 EST
  });
  it("closes from Friday 20:00 to Sunday 21:00", () => {
    expect(windowAt(at("2026-12-12T01:30:00Z"))).toBe("closed"); // Fri 20:30 EST
    expect(windowAt(at("2026-12-12T16:00:00Z"))).toBe("closed"); // Saturday
    expect(windowAt(at("2026-12-14T01:59:00Z"))).toBe("closed"); // Sun 20:59 EST
    expect(windowAt(at("2026-12-14T02:00:00Z"))).toBe("extended"); // Sun 21:00 EST = Mon 11:00 KST
  });
  it("is closed on a holiday and around it", () => {
    expect(windowAt(at("2026-12-25T16:00:00Z"))).toBe("closed"); // Christmas
    expect(windowAt(at("2026-12-25T03:00:00Z"))).toBe("closed"); // Christmas Eve 22:00, next day is a holiday
  });
  it("was closed outside regular hours before 23-hour trading began", () => {
    expect(windowAt(at("2026-12-03T03:00:00Z"))).toBe("closed");
  });
  it("marketStatus counts down to the end of the weekend", () => {
    const s = marketStatus(at("2026-12-12T16:00:00Z"));
    expect(s.window).toBe("closed");
    expect(s.windowChangeAt).toBe(at("2026-12-14T02:00:00Z"));
  });
});

describe("closedReason", () => {
  it("tells the weekend from a holiday", () => {
    expect(closedReason(at("2026-12-12T16:00:00Z"))).toBe("weekend");
    expect(closedReason(at("2026-12-12T01:30:00Z"))).toBe("weekend"); // Fri 20:30 EST
    expect(closedReason(at("2026-12-25T16:00:00Z"))).toBe("holiday");
  });
});
