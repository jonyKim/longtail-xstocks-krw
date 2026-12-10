// Every tunable value and shared literal in one place. Safe to import from server and client code.

/** Public address of this deployment. Override with NEXT_PUBLIC_SITE_URL when self-hosting. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://longtail-xstocks-krw.vercel.app").replace(/\/$/, "");
export const SITE_HOST = new URL(SITE_URL).host;
export const MCP_PATH = "/api/mcp";

export const LINKS = {
  coingeckoApi: "https://www.coingecko.com/en/api",
  phantom: "https://phantom.app/",
} as const;

// ---------- Solana ----------
export const USDC_MINT = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
export const USDC_DECIMALS = 6;
/** Where a person goes to swap USDC into a token themselves. Bamjang never builds the transaction. */
export const jupiterSwapUrl = (mint: string) => `https://jup.ag/swap/USDC-${mint}`;
/** A real, public wallet that holds several xStocks (from the CoinGecko Long Tail Builder Kit examples). */
export const EXAMPLE_WALLET = "4gtnFprfzM2CRtRZeh8BuscNFTKvkvF4Cfzb1uneuAJs";

// ---------- "If I spend" amounts (KRW) ----------
export const KRW_AMOUNT = {
  min: 10_000,
  max: 5_000_000_000,
  default: 1_000_000,
  presets: [100_000, 1_000_000, 10_000_000, 50_000_000],
} as const;
export const DEFAULT_ASSET_ID = "nvidia";

// ---------- Best-fill rules ----------
/** Within this gap (%) of the fair price a fill is fair; up to PRICEY_BAND_PCT above it is "a bit pricey". */
export const FAIR_BAND_PCT = 1;
export const PRICEY_BAND_PCT = 3;
/** A gap this large usually means a different unit (a token for a fraction of a share), not a premium. */
export const UNIT_MISMATCH_PCT = 20;
/** Tokens trading less than this in 24h are shown but never recommended (often permissioned or hard to sell). */
export const MIN_ACTIVE_VOLUME_USD = 10_000;
/** Without volume data, a quote with less price impact than this (%) counts as a real market. */
export const MAX_IMPACT_PCT_WITHOUT_VOLUME = 1;
export const MAX_TOKENS_QUOTED = 6;
export const SLIPPAGE_BPS = 50;

// ---------- Data windows ----------
export const CHART_DAYS = 7;
export const MAX_POOLS = 5;
export const MAX_OVERNIGHT_POSITIONS = 10;

// ---------- Server cache lifetimes (seconds) ----------
export const TTL_S = {
  tokenizedAsset: 120,
  tokenMarkets: 60,
  fxRate: 300,
  hourlyPrices: 600,
  pools: 300,
  decimals: 24 * 3600,
  wallet: 30,
  quote: 15,
} as const;
/** Stale values are served (and refreshed in the background) for this many TTLs... */
export const STALE_FACTOR = 10;
/** ...except live quotes, which must stay close to real time. */
export const QUOTE_STALE_FACTOR = 2;
export const CACHE_MAX_ENTRIES = 2_000;

// ---------- Upstream calls ----------
export const UPSTREAM_TIMEOUT_MS = 15_000;
/** How long /api/market waits for since-close moves before answering with what it has. */
export const MARKET_ENRICH_BUDGET_MS = 6_000;

// ---------- Browser refresh intervals (ms) ----------
export const REFRESH_MS = {
  market: 60_000,
  marketWhilePartial: 8_000,
  asset: 60_000,
  quote: 30_000,
  wallet: 60_000,
  marketBadge: 30_000,
  amountDebounce: 500,
  copiedBadge: 2_000,
} as const;

export const STORAGE_KEYS = { lang: "lang", ccy: "ccy" } as const;

/** Colours for places that cannot read CSS variables (OG image). Mirrors globals.css. */
export const BRAND = {
  bg: "#0b1020",
  bgGlow: "#1c2a55",
  text: "#e8ecf6",
  muted: "#8d98b5",
  accent: "#ffd166",
  up: "#ef4444",
  phantom: "#ab9ff2",
  coingecko: "#8dc63f",
} as const;

// ---------- US trading schedule (America/New_York) ----------
/** Regular session. */
export const REGULAR_HOURS = { open: "09:30", close: "16:00", earlyClose: "13:00" } as const;
/**
 * Since Dec 6, 2026 (Dec 7 11:00 KST) Nasdaq and NYSE Arca trade 23 hours a day, 5 days a week:
 * from 21:00 the evening before a trading day until 20:00 on it, with a daily break 20:00-21:00
 * (10:00-11:00 KST in winter). Weekends and holidays stay closed. Liquidity outside regular hours is thin.
 */
export const EXTENDED_HOURS = { start: "21:00", end: "20:00", since: "2026-12-07T02:00:00Z" } as const;
