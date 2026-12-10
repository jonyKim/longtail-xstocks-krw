// Server-side CoinGecko client. The API key never reaches the browser.
// With COINGECKO_API_KEY set (the free hackathon Analyst key works) it calls pro-api.
// Without a key it falls back to the public API, so a judge can run the app with zero setup
// (onchain endpoints and wallet features then degrade gracefully).
import { cached } from "./cache";

const KEY = process.env.COINGECKO_API_KEY || "";
// Free Demo key from the CoinGecko developer dashboard. Uses the public base URL with its own header.
const DEMO_KEY = KEY ? "" : process.env.COINGECKO_DEMO_API_KEY || "";
// COINGECKO_API_BASE lets a proxy that injects the key (e.g. a network secret) use the pro API.
const BASE =
  process.env.COINGECKO_API_BASE ||
  (KEY ? "https://pro-api.coingecko.com/api/v3" : "https://api.coingecko.com/api/v3");

export const hasKey = () => Boolean(KEY || DEMO_KEY) || BASE.includes("pro-api");
const AUTH: Record<string, string> = KEY ? { "x-cg-pro-api-key": KEY } : DEMO_KEY ? { "x-cg-demo-api-key": DEMO_KEY } : {};

export class CgError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function raw<T>(path: string, params: Record<string, string | number | boolean> = {}): Promise<T> {
  const qs = new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)]));
  const url = `${BASE}${path}${qs.size ? `?${qs}` : ""}`;
  for (let attempt = 0; attempt < 3; attempt++) {
    const r = await fetch(url, {
      headers: { accept: "application/json", ...AUTH },
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    if (r.status === 429 && attempt < 2) {
      await new Promise((res) => setTimeout(res, 2500 * (attempt + 1)));
      continue;
    }
    if (!r.ok) throw new CgError(r.status, `CoinGecko ${r.status} on ${path}`);
    return (await r.json()) as T;
  }
  throw new CgError(429, `CoinGecko rate limited on ${path}`);
}

/** Cached GET. ttl in seconds. */
export function cg<T>(path: string, params: Record<string, string | number | boolean> = {}, ttl = 60): Promise<T> {
  const key = path + "?" + new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)]));
  return cached(key, ttl * 1000, () => raw<T>(path, params));
}

// ---------- typed helpers ----------

export type RwaToken = {
  id: string;
  symbol: string;
  name: string;
  platforms: Record<string, string>;
  issuer_details?: { id: string; name: string };
};
export type Rwa = {
  id: string;
  symbol: string;
  name: string;
  image?: { small?: string; thumb?: string };
  tokens?: RwaToken[];
  tokenized_market_data?: {
    current_price: number;
    total_volume: number;
    market_cap: number;
    price_change_percentage_24h: number;
  };
};

export const getRwa = (id: string) =>
  cg<Rwa>(`/rwas/${id}`, { tokens: true, tokenized_market_data: true }, 120);

export type CoinMarket = {
  id: string;
  symbol: string;
  name: string;
  image: string;
  current_price: number | null;
  total_volume: number | null;
  price_change_percentage_24h: number | null;
};

export const getCoinMarkets = (ids: string[]) =>
  ids.length
    ? cg<CoinMarket[]>("/coins/markets", { vs_currency: "usd", ids: ids.join(","), per_page: 250 }, 60)
    : Promise.resolve([] as CoinMarket[]);

/** USD -> KRW, read from USDC's price in both currencies. */
export async function getKrwRate(): Promise<number> {
  const p = await cg<Record<string, { usd: number; krw: number }>>(
    "/simple/price",
    { ids: "usd-coin", vs_currencies: "usd,krw" },
    300,
  );
  const u = p["usd-coin"];
  return u.krw / u.usd;
}

/** Hourly prices for the last N days (2-90 days returns hourly points). */
export const getHourly = (coinId: string, days = 7) =>
  cg<{ prices: [number, number][] }>(`/coins/${coinId}/market_chart`, { vs_currency: "usd", days }, 600);

export type Pool = {
  attributes: { name: string; address: string; reserve_in_usd: string; volume_usd: { h24: string } };
  relationships?: { dex?: { data?: { id: string } } };
};
export const getSolPools = (mint: string) =>
  cg<{ data: Pool[] }>(`/onchain/networks/solana/tokens/${mint}/pools`, {}, 300);
