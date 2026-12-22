// Use case: read-only view of the tokenized US stocks a Solana wallet holds, valued in won.
import "server-only";
import { isSolAddress } from "../address";
import { mapLimit } from "../async";
import { MAX_OVERNIGHT_POSITIONS } from "../config";
import { sinceClose } from "../domain/since-close";
import { badRequest } from "../errors";
import { chain, marketData } from "../sources";
import type { WalletResponse } from "../types";
import { hourlyPrices, loadCatalog } from "./catalog";

const CHART_CONCURRENCY = 3;
export const BAD_ADDRESS_ERROR = "Not a Solana address";

export async function getWalletOvernight(address: string): Promise<WalletResponse> {
  if (!isSolAddress(address)) throw badRequest(BAD_ADDRESS_ERROR);
  const [rows, holdings, krwPerUsd] = await Promise.all([loadCatalog(), chain.getTokenHoldings(address), marketData.getKrwPerUsd()]);
  // The token list tells us which mints are stocks and what they cost. If none of it loaded, an empty wallet
  // would be a wrong answer; if part of it is missing, the answer says so.
  const missing = rows.filter((r) => !r.data).length;
  if (rows.length && missing === rows.length) throw new Error("No market data for the wallet view");
  const byMint = new Map(rows.flatMap((r) => r.solTokens.map((token) => [token.mint, { asset: r.asset, token, fairUsd: r.data?.fairUsd ?? null }] as const)));

  const held = holdings
    .flatMap((h) => {
      const m = byMint.get(h.mint);
      if (!m) return [];
      const priceUsd = m.token.priceUsd ?? m.fairUsd ?? 0;
      return [{ coinId: m.token.coinId, asset: m.asset, token: m.token, amount: h.amount, priceUsd, valueUsd: priceUsd * h.amount }];
    })
    .sort((a, b) => b.valueUsd - a.valueUsd);

  // "While Wall Street was closed": how much each holding moved since the last US close.
  const overnight = await mapLimit(held.slice(0, MAX_OVERNIGHT_POSITIONS), CHART_CONCURRENCY, async (p) => {
    const sc = sinceClose(await hourlyPrices(p.coinId));
    return sc ? { pct: sc.changePct, usd: p.amount * (sc.lastPrice - sc.closePrice) } : null;
  });
  const known = overnight.filter((o) => o !== null);

  return {
    updatedAt: Date.now(),
    address,
    krwPerUsd,
    totalUsd: held.reduce((s, p) => s + p.valueUsd, 0),
    sinceCloseUsd: known.length ? known.reduce((s, o) => s + o.usd, 0) : null,
    positions: held.map((p, i) => ({
      ticker: p.asset.ticker,
      assetId: p.asset.id,
      name: p.asset.name,
      nameKo: p.asset.nameKo,
      symbol: p.token.symbol,
      issuer: p.token.issuer,
      mint: p.token.mint,
      amount: p.amount,
      priceUsd: p.priceUsd,
      valueUsd: p.valueUsd,
      change24h: p.token.change24h,
      sinceClosePct: overnight[i]?.pct ?? null,
      sinceCloseUsd: overnight[i]?.usd ?? null,
    })),
    otherTokens: holdings.length - held.length,
    partial: missing > 0 || held.some((p) => !(p.priceUsd > 0)),
  };
}
