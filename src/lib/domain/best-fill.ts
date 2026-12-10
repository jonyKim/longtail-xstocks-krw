// The best-fill rules: turn a raw swap quote into "what do I really pay", and pick the token to recommend.
import { MAX_IMPACT_PCT_WITHOUT_VOLUME, MIN_ACTIVE_VOLUME_USD, UNIT_MISMATCH_PCT } from "../config";
import type { SwapQuote } from "../ports";
import type { QuoteRow, RoutableQuote, SolToken } from "../types";

export const NO_ROUTE = "No route";
export const UNKNOWN_DECIMALS = "Unknown token decimals";

export function evaluateFill(
  token: SolToken,
  input: { usd: number; fairUsd: number | null; decimals: number | undefined; quote: SwapQuote | null; error?: string | null },
): QuoteRow {
  const { usd, fairUsd, decimals, quote } = input;
  if (!quote || decimals === undefined) {
    return { ...token, routable: false, error: input.error ?? (quote ? UNKNOWN_DECIMALS : NO_ROUTE) };
  }
  const shares = Number(quote.outAmountRaw) / 10 ** decimals;
  if (!(shares > 0)) return { ...token, routable: false, error: NO_ROUTE };
  const effectivePriceUsd = usd / shares;
  const vsFairPct = fairUsd ? (effectivePriceUsd / fairUsd - 1) * 100 : null;
  const vsTokenPct = token.priceUsd ? (effectivePriceUsd / token.priceUsd - 1) * 100 : null;
  // A huge gap usually means a different unit (e.g. a token for a fraction of a share), not a real premium.
  const comparable = vsFairPct !== null && Math.abs(vsFairPct) < UNIT_MISMATCH_PCT;
  // Tokens with almost no trading are often permissioned (KYC-gated) or hard to sell later,
  // so they are shown but never recommended. If volume data is missing (e.g. rate-limited),
  // fall back to the quote itself: a low price impact means a real market.
  const active =
    token.volumeUsd == null
      ? quote.priceImpactPct !== null && quote.priceImpactPct < MAX_IMPACT_PCT_WITHOUT_VOLUME
      : token.volumeUsd >= MIN_ACTIVE_VOLUME_USD;
  return {
    ...token,
    routable: true,
    shares,
    effectivePriceUsd,
    priceImpactPct: quote.priceImpactPct,
    vsFairPct,
    vsTokenPct,
    comparable,
    active,
    route: quote.route,
  };
}

export const isRoutable = (r: QuoteRow): r is RoutableQuote => r.routable;

/** The cheapest token that is comparable to the stock and actively traded. */
export function pickBest(rows: QuoteRow[]): RoutableQuote | null {
  const ranked = rows
    .filter(isRoutable)
    .filter((r) => r.comparable && r.active)
    .sort((a, b) => a.effectivePriceUsd - b.effectivePriceUsd);
  return ranked[0] ?? null;
}
