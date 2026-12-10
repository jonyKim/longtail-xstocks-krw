// Ports: what the app needs from the outside world, in its own terms.
// Adapters in ./adapters implement these for CoinGecko, Jupiter and Solana RPC; ./sources.ts picks them.
// Swapping a provider (another RPC, another DEX aggregator, a test double) touches one adapter, nothing else.

export type PricePoint = [timestampMs: number, priceUsd: number];

export type TokenizedAssetToken = { coinId: string; symbol: string; issuer: string | null; solanaMint: string | null };
/** A real-world stock or ETF and every token that tracks it. */
export type TokenizedAsset = {
  id: string;
  image: string | null;
  /** Aggregated price across all issuers. */
  fairUsd: number | null;
  change24h: number | null;
  tokens: TokenizedAssetToken[];
};
export type TokenMarket = { coinId: string; priceUsd: number | null; volumeUsd: number | null; change24h: number | null; image: string | null };
export type LiquidityPool = { name: string; address: string; dex: string | null; liquidityUsd: number; volume24hUsd: number };

export interface MarketDataSource {
  /** True when an API key is configured (higher limits, onchain pools). */
  readonly keyed: boolean;
  getTokenizedAsset(id: string): Promise<TokenizedAsset>;
  getTokenMarkets(coinIds: string[]): Promise<TokenMarket[]>;
  getKrwPerUsd(): Promise<number>;
  getHourlyPrices(coinId: string, days: number): Promise<PricePoint[]>;
  getSolanaPools(mint: string, limit: number): Promise<LiquidityPool[]>;
}

export type SwapQuote = { outAmountRaw: string; priceImpactPct: number | null; route: string[] };

export interface QuoteSource {
  /** Quote for spending an exact raw input amount. Null when there is no route. Read-only: never builds a transaction. */
  quoteExactIn(inputMint: string, outputMint: string, rawAmount: bigint): Promise<SwapQuote | null>;
}

export type Holding = { mint: string; amount: number };

export interface ChainReader {
  getTokenDecimals(mints: string[]): Promise<Record<string, number>>;
  /** Every fungible token balance a wallet holds. Public data; nothing is signed. */
  getTokenHoldings(owner: string): Promise<Holding[]>;
}
