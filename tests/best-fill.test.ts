import { describe, expect, it } from "vitest";
import { MIN_ACTIVE_VOLUME_USD } from "@/lib/config";
import { evaluateFill, NO_ROUTE, pickBest, UNKNOWN_DECIMALS } from "@/lib/domain/best-fill";
import type { SwapQuote } from "@/lib/ports";
import type { SolToken } from "@/lib/types";

const token = (over: Partial<SolToken> = {}): SolToken => ({
  coinId: "nvidia-xstock", symbol: "NVDAX", issuer: "xStocks", mint: "MintA", priceUsd: 100, volumeUsd: 1_000_000, change24h: 0, ...over,
});
const quote = (shares: number, decimals = 8, impactPct: number | null = 0.1): SwapQuote => ({
  outAmountRaw: String(Math.round(shares * 10 ** decimals)), priceImpactPct: impactPct, route: ["Raydium"],
});

describe("evaluateFill", () => {
  it("computes the real price per share and the gap to fair", () => {
    const r = evaluateFill(token(), { usd: 1_010, fairUsd: 100, decimals: 8, quote: quote(10) });
    expect(r).toMatchObject({ routable: true, shares: 10, effectivePriceUsd: 101, comparable: true, active: true });
    expect(r.routable && r.vsFairPct).toBeCloseTo(1, 6);
  });
  it("reports no route when Jupiter has none", () => {
    expect(evaluateFill(token(), { usd: 1_000, fairUsd: 100, decimals: 8, quote: null })).toMatchObject({ routable: false, error: NO_ROUTE });
  });
  it("keeps the upstream error message", () => {
    expect(evaluateFill(token(), { usd: 1_000, fairUsd: 100, decimals: 8, quote: null, error: "Jupiter 500" })).toMatchObject({ error: "Jupiter 500" });
  });
  it("refuses to guess decimals", () => {
    expect(evaluateFill(token(), { usd: 1_000, fairUsd: 100, decimals: undefined, quote: quote(10) })).toMatchObject({ routable: false, error: UNKNOWN_DECIMALS });
  });
  it("treats a zero output as no route", () => {
    expect(evaluateFill(token(), { usd: 1_000, fairUsd: 100, decimals: 8, quote: quote(0) })).toMatchObject({ routable: false });
  });
  it("flags a different unit instead of a premium", () => {
    expect(evaluateFill(token(), { usd: 1_000, fairUsd: 100, decimals: 8, quote: quote(100) })).toMatchObject({ routable: true, comparable: false });
  });
  it("marks thinly traded tokens inactive", () => {
    expect(evaluateFill(token({ volumeUsd: MIN_ACTIVE_VOLUME_USD - 1 }), { usd: 1_000, fairUsd: 100, decimals: 8, quote: quote(10) })).toMatchObject({ active: false });
  });
  it("falls back to price impact when volume is unknown", () => {
    const input = { usd: 1_000, fairUsd: 100, decimals: 8 };
    expect(evaluateFill(token({ volumeUsd: null }), { ...input, quote: quote(10, 8, 0.2) })).toMatchObject({ active: true });
    expect(evaluateFill(token({ volumeUsd: null }), { ...input, quote: quote(10, 8, 5) })).toMatchObject({ active: false });
    expect(evaluateFill(token({ volumeUsd: null }), { ...input, quote: quote(10, 8, null) })).toMatchObject({ active: false });
  });
});

describe("pickBest", () => {
  const input = { usd: 1_000, fairUsd: 100, decimals: 8 };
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
