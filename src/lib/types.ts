// The API contract: what our routes return and what pages and MCP tools consume. One definition for all three.
import type { Asset } from "./assets";
import type { SessionKind, TradingWindow } from "./session";

export type Currency = "KRW" | "USD";

export type MarketStatus = { kind: SessionKind; nextChangeAt: number; window: TradingWindow; windowChangeAt: number; lastCloseAt: number };
export type SinceClose = { closeAt: number; closePrice: number; lastPrice: number; changePct: number };

/** One Solana token of a tokenized stock, from one issuer. */
export type SolToken = {
  coinId: string;
  symbol: string;
  issuer: string;
  mint: string;
  priceUsd: number | null;
  volumeUsd: number | null;
  change24h: number | null;
  image?: string;
};

export type MarketRow = Asset & {
  image: string | null;
  fairUsd: number | null;
  change24h: number | null;
  solanaTokens: number;
  topToken: SolToken | null;
  sinceClose: SinceClose | null;
};
export type MarketResponse = {
  updatedAt: number;
  krwPerUsd: number | null;
  market: MarketStatus;
  keyed: boolean;
  /** True while some since-close moves are still loading; ask again shortly. */
  partial: boolean;
  assets: MarketRow[];
};

export type ChartPoint = { t: number; p: number; s: SessionKind };
export type PoolRow = { name: string; address: string; dex: string | null; liquidityUsd: number; volume24hUsd: number };
export type AssetDetailResponse = {
  updatedAt: number;
  krwPerUsd: number | null;
  market: MarketStatus;
  keyed: boolean;
  asset: Asset & { image: string | null };
  fairUsd: number | null;
  change24h: number | null;
  solanaTokens: SolToken[];
  chart: { coinId: string | null; points: ChartPoint[] };
  sinceClose: SinceClose | null;
  pools: PoolRow[] | null;
};

export type UnroutableQuote = SolToken & { routable: false; error: string };
export type RoutableQuote = SolToken & {
  routable: true;
  shares: number;
  effectivePriceUsd: number;
  priceImpactPct: number | null;
  vsFairPct: number | null;
  vsTokenPct: number | null;
  /** False when the gap to fair is so large the token is a different unit. */
  comparable: boolean;
  /** False when the token barely trades. */
  active: boolean;
  route: string[];
};
export type QuoteRow = RoutableQuote | UnroutableQuote;
export type QuoteResponse = {
  updatedAt: number;
  asset: Asset;
  krwAmount: number;
  krwPerUsd: number;
  usdAmount: number;
  fairUsd: number | null;
  /** Mint of the recommended token, or null. */
  best: string | null;
  results: QuoteRow[];
};

export type WalletPosition = {
  ticker: string;
  assetId: string;
  name: string;
  nameKo: string;
  symbol: string;
  issuer: string;
  mint: string;
  amount: number;
  priceUsd: number;
  valueUsd: number;
  change24h: number | null;
  sinceClosePct: number | null;
  sinceCloseUsd: number | null;
};
export type WalletResponse = {
  updatedAt: number;
  address: string;
  krwPerUsd: number;
  totalUsd: number;
  sinceCloseUsd: number | null;
  positions: WalletPosition[];
  otherTokens: number;
  /** True when some market data could not be loaded: positions may be missing or unpriced, so the total is a floor. */
  partial: boolean;
};

export type ApiError = { error: string };
