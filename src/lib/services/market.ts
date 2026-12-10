// Use case: the watchlist. Every stock in won, with the move since Wall Street closed.
import "server-only";
import { mapLimit, sleep } from "../async";
import { MARKET_ENRICH_BUDGET_MS } from "../config";
import { sinceClose } from "../domain/since-close";
import { marketStatus } from "../session";
import { marketData } from "../sources";
import type { MarketResponse, SinceClose } from "../types";
import { hourlyPrices, krwPerUsdOrNull, loadCatalog } from "./catalog";

const CHART_CONCURRENCY = 2;

export async function getMarket(): Promise<MarketResponse> {
  const [rows, krwPerUsd] = await Promise.all([loadCatalog(), krwPerUsdOrNull()]);

  // Since-close needs one chart call per stock. On a cold cache with the keyless public API that can take
  // a long time, so answer with what is ready within the budget; the rest keeps loading into the cache
  // and the next request picks it up.
  const closes: (SinceClose | null | undefined)[] = rows.map((r) => (r.solTokens[0] ? undefined : null));
  const loading = mapLimit(rows, CHART_CONCURRENCY, async (r, i) => {
    const top = r.solTokens[0];
    if (top) closes[i] = sinceClose(await hourlyPrices(top.coinId));
  });
  await Promise.race([loading, sleep(MARKET_ENRICH_BUDGET_MS)]);
  const settled = [...closes];

  return {
    updatedAt: Date.now(),
    krwPerUsd,
    market: marketStatus(),
    keyed: marketData.keyed,
    partial: settled.some((c) => c === undefined),
    assets: rows.map((r, i) => ({
      ...r.asset,
      image: r.data?.image ?? null,
      fairUsd: r.data?.fairUsd ?? null,
      change24h: r.data?.change24h ?? null,
      solanaTokens: r.solTokens.length,
      topToken: r.solTokens[0] ?? null,
      sinceClose: settled[i] ?? null,
    })),
  };
}
