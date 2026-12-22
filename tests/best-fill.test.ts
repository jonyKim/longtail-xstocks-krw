import { describe, expect, it } from "vitest";
import { MIN_ACTIVE_VOLUME_USD } from "@/lib/config";
import { evaluateFill, NO_ROUTE, pickBest, uiMultiplier, UNKNOWN_DECIMALS } from "@/lib/domain/best-fill";
import type { MintInfo, SwapQuote } from "@/lib/ports";
import type { SolToken } from "@/lib/types";

const token = (over: Partial<SolToken> = {}): SolToken => ({
  coinId: "nvidia-xstock", symbol: "NVDAX", issuer: "xStocks", mint: "MintA", priceUsd: 100, volumeUsd: 1_000_000, change24h: 0, ...over,
});
const quote = (shares: number, decimals = 8, impactPct: number | null = 0.1): SwapQuote => ({
  outAmountRaw: String(Math.round(shares * 10 ** decimals)), priceImpactPct: impactPct, route: ["Raydium"],
});

/** A mint without a dividend multiplier. */
const PLAIN: MintInfo = { decimals: 8, uiScale: null };

describe("evaluateFill", () => {
  it("computes the real price per share and the gap to fair", () => {
    const r = evaluateFill(token(), { usd: 1_010, fairUsd: 100, mint: PLAIN, quote: quote(10) });
    expect(r).toMatchObject({ routable: true, shares: 10, effectivePriceUsd: 101, comparable: true, active: true });
    expect(r.routable && r.vsFairPct).toBeCloseTo(1, 6);
  });
  it("reports no route when Jupiter has none", () => {
    expect(evaluateFill(token(), { usd: 1_000, fairUsd: 100, mint: PLAIN, quote: null })).toMatchObject({ routable: false, error: NO_ROUTE });
  });
  it("keeps the upstream error message", () => {
    expect(evaluateFill(token(), { usd: 1_000, fairUsd: 100, mint: PLAIN, quote: null, error: "Jupiter 500" })).toMatchObject({ error: "Jupiter 500" });
  });
  it("refuses to guess decimals", () => {
    expect(evaluateFill(token(), { usd: 1_000, fairUsd: 100, mint: undefined, quote: quote(10) })).toMatchObject({ routable: false, error: UNKNOWN_DECIMALS });
  });
  it("treats a zero output as no route", () => {
    expect(evaluateFill(token(), { usd: 1_000, fairUsd: 100, mint: PLAIN, quote: quote(0) })).toMatchObject({ routable: false });
  });
  it("flags a different unit instead of a premium", () => {
    expect(evaluateFill(token(), { usd: 1_000, fairUsd: 100, mint: PLAIN, quote: quote(100) })).toMatchObject({ routable: true, comparable: false });
  });
  it("marks thinly traded tokens inactive", () => {
    expect(evaluateFill(token({ volumeUsd: MIN_ACTIVE_VOLUME_USD - 1 }), { usd: 1_000, fairUsd: 100, mint: PLAIN, quote: quote(10) })).toMatchObject({ active: false });
  });
  it("falls back to price impact when volume is unknown", () => {
    const input = { usd: 1_000, fairUsd: 100, mint: PLAIN };
    expect(evaluateFill(token({ volumeUsd: null }), { ...input, quote: quote(10, 8, 0.2) })).toMatchObject({ active: true });
    expect(evaluateFill(token({ volumeUsd: null }), { ...input, quote: quote(10, 8, 5) })).toMatchObject({ active: false });
    expect(evaluateFill(token({ volumeUsd: null }), { ...input, quote: quote(10, 8, null) })).toMatchObject({ active: false });
  });
});

describe("pickBest", () => {
  const input = { usd: 1_000, fairUsd: 100, mint: PLAIN };
  it("picks the cheapest comparable, active token", () => {
    const rows = [
      evaluateFill(token({ mint: "pricey" }), { ...input, quote: quote(9.8) }),
      evaluateFill(token({ mint: "cheapest" }), { ...input, quote: quote(10.05) }),
      evaluateFill(token({ mint: "thin", volumeUsd: 10 }), { ...input, quote: quote(11) }),
      evaluateFill(token({ mint: "other-unit" }), { ...input, quote: quote(1000) }),
      evaluateFill(token({ mint: "no-route" }), { ...input, quote: null }),
    ];
    expect(pickBest(rows)?.mint).toBe("cheapest");
  });
  it("recommends nothing when no token qualifies", () => {
    expect(pickBest([evaluateFill(token(), { ...input, quote: null })])).toBeNull();
  });
});

describe("dividend multiplier (Token-2022 scaled UI amount)", () => {
  const scaled = (multiplier: number): MintInfo => ({ decimals: 8, uiScale: { multiplier, newMultiplier: multiplier, newMultiplierAt: 0 } });
  it("is 1 without the extension, and switches to the new multiplier at its time", () => {
    const scale = { multiplier: 1.01, newMultiplier: 1.02, newMultiplierAt: 1_800_000_000 };
    expect(uiMultiplier(null)).toBe(1);
    expect(uiMultiplier(scale, 1_800_000_000 * 1000 - 1)).toBe(1.01);
    expect(uiMultiplier(scale, 1_800_000_000 * 1000)).toBe(1.02);
  });
  it("does not read a 1% multiplier as a 1% premium", () => {
    // $1,000 buys 9.9 raw tokens worth 1.01 shares each: 9.999 shares at about $100.01, not $101.01.
    const r = evaluateFill(token(), { usd: 1_000, fairUsd: 100, mint: scaled(1.01), quote: quote(9.9) });
    expect(r.routable && r.shares).toBeCloseTo(9.999, 6);
    expect(r.routable && r.vsFairPct).toBeCloseTo(0.01, 2);
  });
  it("can change which token is cheapest", () => {
    const rows = [
      evaluateFill(token({ mint: "plain" }), { usd: 1_000, fairUsd: 100, mint: PLAIN, quote: quote(9.97) }),
      evaluateFill(token({ mint: "scaled" }), { usd: 1_000, fairUsd: 100, mint: scaled(1.012), quote: quote(9.9) }),
    ];
    expect(pickBest(rows)?.mint).toBe("scaled");
  });
});
