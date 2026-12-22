// What people are told when a data source is down: an outage, never a wrong statement about the market.
import { beforeEach, describe, expect, it, vi } from "vitest";

const MINTS = { M1: { decimals: 8, uiScale: null }, M2: { decimals: 8, uiScale: null } };
const state = {
  mints: (async () => MINTS) as () => Promise<unknown>,
  catalog: [] as unknown[],
  quote: (async () => null) as () => Promise<unknown>,
  holdings: [] as { mint: string; amount: number }[],
};
vi.mock("server-only", () => ({}));
vi.mock("@/lib/services/catalog", () => ({ loadCatalog: async () => state.catalog, hourlyPrices: async () => [] }));
vi.mock("@/lib/sources", () => ({
  marketData: { getKrwPerUsd: async () => 1400 },
  chain: { getMintInfo: () => state.mints(), getTokenHoldings: async () => state.holdings },
  quotes: { quoteExactIn: () => state.quote() },
}));

const { getBestFill } = await import("@/lib/services/best-fill");
const { getWalletOvernight } = await import("@/lib/services/wallet");

const token = (mint: string) => ({ coinId: `c-${mint}`, symbol: "NVDAx", issuer: "I", mint, priceUsd: 100, volumeUsd: 1, change24h: 0 });
const row = (id: string, ok = true) => ({ asset: { id, ticker: "NVDA", name: "Nvidia", nameKo: "엔비디아" }, data: ok ? { fairUsd: 100 } : null, solTokens: ok ? [token("M1"), token("M2")] : [] });

describe("getBestFill when Jupiter is down", () => {
  beforeEach(() => void (state.catalog = [row("nvidia")]));
  it("is an outage, not 'can't be bought'", async () => {
    state.quote = async () => { throw new Error("Jupiter 503"); };
    await expect(getBestFill("nvidia", 1_000_000)).rejects.toThrow(/Quotes unavailable/);
  });
  it("still says 'no route' when Jupiter answered that there is none", async () => {
    state.quote = async () => null;
    const r = await getBestFill("nvidia", 1_000_000);
    expect(r.results.every((t) => !t.routable)).toBe(true);
    expect(r.best).toBeNull();
  });
  it("is an outage when the mint accounts cannot be read", async () => {
    state.quote = async () => ({ outAmountRaw: "700000000", priceImpactPct: 0, route: [] });
    state.mints = async () => { throw new Error("Solana RPC 429"); };
    await expect(getBestFill("nvidia", 1_000_000)).rejects.toThrow("Solana RPC 429");
    state.mints = async () => MINTS;
    expect((await getBestFill("nvidia", 1_000_000)).results[0].routable).toBe(true);
  });
});

describe("wallet when market data is missing", () => {
  const ADDRESS = "11111111111111111111111111111111";
  it("fails instead of showing an empty wallet when nothing loaded", async () => {
    state.catalog = [row("nvidia", false), row("tesla", false)];
    state.holdings = [{ mint: "M1", amount: 2 }];
    await expect(getWalletOvernight(ADDRESS)).rejects.toThrow(/No market data/);
  });
  it("marks the answer partial when some of it is missing", async () => {
    state.catalog = [row("nvidia"), row("tesla", false)];
    state.holdings = [{ mint: "M1", amount: 2 }];
    const w = await getWalletOvernight(ADDRESS);
    expect(w).toMatchObject({ partial: true, totalUsd: 200 });
    state.catalog = [row("nvidia")];
    expect((await getWalletOvernight(ADDRESS)).partial).toBe(false);
  });
});
