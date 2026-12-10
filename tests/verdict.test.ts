import { describe, expect, it } from "vitest";
import { FAIR_BAND_PCT, PRICEY_BAND_PCT } from "@/lib/config";
import { answerParts, verdict } from "@/lib/verdict";

describe("verdict", () => {
  it("has no opinion without a number", () => {
    expect(verdict(null)).toBeNull();
    expect(verdict(undefined)).toBeNull();
  });
  it("calls a fill near the fair price fair", () => {
    expect(verdict(0)).toBe("good");
    expect(verdict(FAIR_BAND_PCT - 0.01)).toBe("good");
    expect(verdict(-(FAIR_BAND_PCT - 0.01))).toBe("good");
  });
  it("grades a premium as a bit pricey, then expensive", () => {
    expect(verdict(FAIR_BAND_PCT)).toBe("warn");
    expect(verdict(PRICEY_BAND_PCT - 0.01)).toBe("warn");
    expect(verdict(PRICEY_BAND_PCT)).toBe("bad");
    expect(verdict(15)).toBe("bad");
  });
  it("never calls a discount expensive", () => {
    expect(verdict(-FAIR_BAND_PCT)).toBe("cheap");
    expect(verdict(-4)).toBe("cheap");
    expect(verdict(-19)).toBe("cheap");
  });
});

describe("answerParts", () => {
  const base = { krw: 1_000_000, ticker: "NVDA", shares: 5.9, issuer: "xStocks" };
  const sentence = (lang: "en" | "ko", vsFairPct: number) => {
    const a = answerParts(lang, { ...base, vsFairPct });
    return `${a.lead}${a.shares}${a.mid}${a.verdict} ${a.where}`;
  };
  it("writes the English sentence", () => {
    expect(sentence("en", 0.16)).toBe("Right now, ₩1,000,000 buys 5.90 shares of NVDA, 0.16% above the fair price: a fair fill. Best place: xStocks.");
  });
  it("writes the Korean sentence with 만 원 units", () => {
    expect(sentence("ko", 0.16)).toBe("지금 100만 원이면 NVDA 5.90주를 살 수 있어요. 적정가 대비 +0.16%로 적정한 가격이에요. 가장 유리한 곳: xStocks");
  });
  it("does not contradict itself on a discount", () => {
    expect(sentence("en", -4)).toContain("4.00% below the fair price: cheaper than fair right now.");
    expect(sentence("ko", -4)).not.toContain("비싸");
  });
});
