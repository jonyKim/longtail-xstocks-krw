// Use case: "If I spend ₩X on this stock right now, which Solana token gives me the most, and what does it really cost?"
import "server-only";
import { assetById } from "../assets";
import { KRW_AMOUNT, MAX_TOKENS_QUOTED, USDC_DECIMALS, USDC_MINT } from "../config";
import { evaluateFill, pickBest } from "../domain/best-fill";
import { badRequest, notFound } from "../errors";
import { chain, marketData, quotes } from "../sources";
import type { QuoteResponse } from "../types";
import { loadCatalog } from "./catalog";

const won = (n: number) => `₩${n.toLocaleString("en-US")}`;
export const AMOUNT_RANGE_ERROR = `Amount must be between ${won(KRW_AMOUNT.min)} and ${won(KRW_AMOUNT.max)}`;

export async function getBestFill(assetId: string, krwAmount: number): Promise<QuoteResponse> {
  const asset = assetById(assetId);
  if (!asset) throw notFound("asset");
  if (!Number.isFinite(krwAmount) || krwAmount < KRW_AMOUNT.min || krwAmount > KRW_AMOUNT.max) throw badRequest(AMOUNT_RANGE_ERROR);

  const [[row], krwPerUsd] = await Promise.all([loadCatalog([asset]), marketData.getKrwPerUsd()]);
  // No token list means the data source could not be reached (e.g. rate limited): say so instead of "no route".
  if (!row.data) throw new Error(`No market data for ${asset.id}`);

  const usd = krwAmount / krwPerUsd;
  const usdcRaw = BigInt(Math.round(usd * 10 ** USDC_DECIMALS));
  const tokens = row.solTokens.slice(0, MAX_TOKENS_QUOTED);
  // Without the mint accounts no quote can be turned into shares, so a failure here is an outage and is thrown.
  const mints = await chain.getMintInfo(tokens.map((t) => t.mint));

  let quoteFailures = 0;
  const results = await Promise.all(
    tokens.map(async (token) => {
      try {
        const quote = await quotes.quoteExactIn(USDC_MINT, token.mint, usdcRaw);
        return evaluateFill(token, { usd, fairUsd: row.data!.fairUsd, mint: mints[token.mint], quote });
      } catch (e) {
        quoteFailures++;
        const error = e instanceof Error ? e.message : String(e);
        return evaluateFill(token, { usd, fairUsd: row.data!.fairUsd, mint: mints[token.mint], quote: null, error });
      }
    }),
  );
  // "No route" is a statement about the market; a quote service that didn't answer is not. If nothing could be
  // quoted and at least one request failed, report an outage instead of "can't be bought".
  if (quoteFailures > 0 && !results.some((r) => r.routable)) {
    throw new Error(`Quotes unavailable for ${asset.id} (${quoteFailures} of ${tokens.length} failed)`);
  }

  return {
    updatedAt: Date.now(),
    asset,
    krwAmount,
    krwPerUsd,
    usdAmount: usd,
    fairUsd: row.data.fairUsd,
    best: pickBest(results)?.mint ?? null,
    results,
  };
}
