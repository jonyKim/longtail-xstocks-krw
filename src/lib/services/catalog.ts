// The watchlist with each stock's Solana tokens. Shared by every use case.
import "server-only";
import { ASSETS, type Asset } from "../assets";
import { mapLimit } from "../async";
import { CHART_DAYS } from "../config";
import type { PricePoint, TokenMarket, TokenizedAsset } from "../ports";
import { marketData } from "../sources";
import type { SolToken } from "../types";

const ASSET_CONCURRENCY = 3;
const UNKNOWN_ISSUER = "Unknown issuer";

export type CatalogRow = { asset: Asset; data: TokenizedAsset | null; solTokens: SolToken[] };

function solanaTokensOf(data: TokenizedAsset, markets: Map<string, TokenMarket>): SolToken[] {
  return data.tokens
    .filter((t) => t.solanaMint)
    .map((t) => {
      const m = markets.get(t.coinId);
      return {
        coinId: t.coinId,
        symbol: t.symbol.toUpperCase(),
        issuer: t.issuer || UNKNOWN_ISSUER,
        mint: t.solanaMint as string,
        priceUsd: m?.priceUsd ?? null,
        volumeUsd: m?.volumeUsd ?? null,
        change24h: m?.change24h ?? null,
        image: m?.image ?? undefined,
      };
    })
    .sort((a, b) => (b.volumeUsd ?? 0) - (a.volumeUsd ?? 0));
}

/** Loads the given stocks. A stock whose data cannot be fetched comes back with `data: null`. */
export async function loadCatalog(assets: readonly Asset[] = ASSETS): Promise<CatalogRow[]> {
  const all = await mapLimit([...assets], ASSET_CONCURRENCY, (a) => marketData.getTokenizedAsset(a.id).catch(() => null));
  const coinIds = all.flatMap((d) => (d?.tokens ?? []).filter((t) => t.solanaMint).map((t) => t.coinId));
  const markets = new Map((await marketData.getTokenMarkets([...new Set(coinIds)]).catch(() => [])).map((m) => [m.coinId, m]));
  return assets.map((asset, i) => {
    const data = all[i];
    return { asset, data, solTokens: data ? solanaTokensOf(data, markets) : [] };
  });
}

/** One hourly series per token serves the chart, the watchlist and the wallet, so it is fetched once. */
export const hourlyPrices = (coinId: string): Promise<PricePoint[]> =>
  marketData.getHourlyPrices(coinId, CHART_DAYS).catch(() => []);

export const krwPerUsdOrNull = (): Promise<number | null> => marketData.getKrwPerUsd().catch(() => null);
