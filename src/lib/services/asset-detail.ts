// Use case: one stock's page. Its Solana tokens, session chart and pools.
import "server-only";
import { assetById } from "../assets";
import { MAX_POOLS } from "../config";
import { sinceClose, tagSessions } from "../domain/since-close";
import { notFound } from "../errors";
import { marketStatus } from "../session";
import { marketData } from "../sources";
import type { AssetDetailResponse } from "../types";
import { hourlyPrices, krwPerUsdOrNull, loadCatalog } from "./catalog";

export async function getAssetDetail(id: string): Promise<AssetDetailResponse> {
  const asset = assetById(id);
  if (!asset) throw notFound("asset");
  const [[row], krwPerUsd] = await Promise.all([loadCatalog([asset]), krwPerUsdOrNull()]);
  const top = row.solTokens[0];
  const [prices, pools] = await Promise.all([
    top ? hourlyPrices(top.coinId) : [],
    // Pools need an API key (onchain endpoints); without one the section is simply skipped.
    top ? marketData.getSolanaPools(top.mint, MAX_POOLS).catch(() => null) : null,
  ]);
  return {
    updatedAt: Date.now(),
    krwPerUsd,
    market: marketStatus(),
    keyed: marketData.keyed,
    asset: { ...asset, image: row.data?.image ?? null },
    fairUsd: row.data?.fairUsd ?? null,
    change24h: row.data?.change24h ?? null,
    solanaTokens: row.solTokens,
    chart: { coinId: top?.coinId ?? null, points: tagSessions(prices) },
    sinceClose: sinceClose(prices),
    pools,
  };
}
