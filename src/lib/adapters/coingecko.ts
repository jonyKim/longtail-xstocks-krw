// CoinGecko adapter: every price, token list and chart. Server only, so the API key never reaches the browser.
// With COINGECKO_API_KEY set (the free hackathon Analyst key works) it calls pro-api.
// Without a key it falls back to the public API, so the app runs with zero setup
// (onchain endpoints then degrade gracefully).
import "server-only";
import { sleep } from "../async";
import { cached } from "../cache";
import { TTL_S, UPSTREAM_TIMEOUT_MS } from "../config";
import type { LiquidityPool, MarketDataSource, PricePoint, TokenMarket, TokenizedAsset } from "../ports";

const KEY = process.env.COINGECKO_API_KEY || "";
// Free Demo key from the CoinGecko developer dashboard. Uses the public base URL with its own header.
const DEMO_KEY = KEY ? "" : process.env.COINGECKO_DEMO_API_KEY || "";
const PRO_BASE = "https://pro-api.coingecko.com/api/v3";
const PUBLIC_BASE = "https://api.coingecko.com/api/v3";
// COINGECKO_API_BASE lets a proxy that injects the key use the pro API.
const BASE = process.env.COINGECKO_API_BASE || (KEY ? PRO_BASE : PUBLIC_BASE);
const AUTH: Record<string, string> = KEY ? { "x-cg-pro-api-key": KEY } : DEMO_KEY ? { "x-cg-demo-api-key": DEMO_KEY } : {};

const MAX_ATTEMPTS = 3;
const RATE_LIMIT_BACKOFF_MS = 2_500;
const FX_REFERENCE_COIN = "usd-coin";
const MARKETS_PAGE_SIZE = 250;

export class CoinGeckoError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
    this.name = "CoinGeckoError";
  }
}

type Params = Record<string, string | number | boolean>;
const query = (params: Params) => new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)]));

async function request<T>(path: string, params: Params): Promise<T> {
  const qs = query(params);
  const url = `${BASE}${path}${qs.size ? `?${qs}` : ""}`;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const r = await fetch(url, {
      headers: { accept: "application/json", ...AUTH },
      cache: "no-store",
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });
    if (r.status === 429 && attempt < MAX_ATTEMPTS) {
      await sleep(RATE_LIMIT_BACKOFF_MS * attempt);
      continue;
    }
    if (!r.ok) throw new CoinGeckoError(r.status, `CoinGecko ${r.status} on ${path}`);
    return (await r.json()) as T;
  }
  throw new CoinGeckoError(429, `CoinGecko rate limited on ${path}`);
}

/** Cached GET. */
const get = <T>(path: string, params: Params, ttlSeconds: number) =>
  cached(`cg:${path}?${query(params)}`, ttlSeconds * 1000, () => request<T>(path, params));

// ---------- CoinGecko response shapes (only the fields we read) ----------
type RwaWire = {
  id: string;
  image?: { small?: string };
  tokens?: { id: string; symbol: string; platforms?: Record<string, string>; issuer_details?: { name?: string } }[];
  tokenized_market_data?: { current_price?: number; price_change_percentage_24h?: number };
};
type CoinMarketWire = {
  id: string;
  image?: string;
  current_price: number | null;
  total_volume: number | null;
  price_change_percentage_24h: number | null;
};
type PoolWire = {
  attributes: { name: string; address: string; reserve_in_usd: string; volume_usd?: { h24?: string } };
  relationships?: { dex?: { data?: { id: string } } };
};

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

export const coingecko: MarketDataSource = {
  keyed: Boolean(KEY || DEMO_KEY) || BASE.includes("pro-api"),

  async getTokenizedAsset(id): Promise<TokenizedAsset> {
    const r = await get<RwaWire>(`/rwas/${encodeURIComponent(id)}`, { tokens: true, tokenized_market_data: true }, TTL_S.tokenizedAsset);
    return {
      id: r.id,
      image: r.image?.small ?? null,
      fairUsd: num(r.tokenized_market_data?.current_price),
      change24h: num(r.tokenized_market_data?.price_change_percentage_24h),
      tokens: (r.tokens ?? []).map((t) => ({
        coinId: t.id,
        symbol: t.symbol,
        issuer: t.issuer_details?.name ?? null,
        solanaMint: t.platforms?.solana || null,
      })),
    };
  },

  async getTokenMarkets(coinIds): Promise<TokenMarket[]> {
    if (!coinIds.length) return [];
    const rows = await get<CoinMarketWire[]>(
      "/coins/markets",
      { vs_currency: "usd", ids: [...coinIds].sort().join(","), per_page: MARKETS_PAGE_SIZE },
      TTL_S.tokenMarkets,
    );
    return rows.map((m) => ({
      coinId: m.id,
      priceUsd: num(m.current_price),
      volumeUsd: num(m.total_volume),
      change24h: num(m.price_change_percentage_24h),
      image: m.image ?? null,
    }));
  },

  /** USD -> KRW, read from USDC's price in both currencies. */
  async getKrwPerUsd(): Promise<number> {
    const p = await get<Record<string, { usd?: number; krw?: number }>>(
      "/simple/price",
      { ids: FX_REFERENCE_COIN, vs_currencies: "usd,krw" },
      TTL_S.fxRate,
    );
    const usd = num(p[FX_REFERENCE_COIN]?.usd);
    const krw = num(p[FX_REFERENCE_COIN]?.krw);
    if (!usd || !krw) throw new CoinGeckoError(502, "CoinGecko returned no USD/KRW rate");
    return krw / usd;
  },

  /** Hourly prices (2-90 days returns hourly points). */
  async getHourlyPrices(coinId, days): Promise<PricePoint[]> {
    const r = await get<{ prices?: PricePoint[] }>(
      `/coins/${encodeURIComponent(coinId)}/market_chart`,
      { vs_currency: "usd", days },
      TTL_S.hourlyPrices,
    );
    return r.prices ?? [];
  },

  /** Needs an API key (onchain endpoints). */
  async getSolanaPools(mint, limit): Promise<LiquidityPool[]> {
    const r = await get<{ data?: PoolWire[] }>(`/onchain/networks/solana/tokens/${encodeURIComponent(mint)}/pools`, {}, TTL_S.pools);
    return (r.data ?? []).slice(0, limit).map((x) => ({
      name: x.attributes.name,
      address: x.attributes.address,
      dex: x.relationships?.dex?.data?.id ?? null,
      liquidityUsd: Number(x.attributes.reserve_in_usd) || 0,
      volume24hUsd: Number(x.attributes.volume_usd?.h24) || 0,
    }));
  },
};
