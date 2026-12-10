import { describe, expect, it } from "vitest";
import { lastCloseBefore, marketStatus, sessionAt } from "@/lib/session";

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
