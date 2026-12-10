// Shared data assembly for the API routes.
import { ASSETS, type Asset } from "./assets";
import { getCoinMarkets, getHourly, getRwa, type CoinMarket, type Rwa } from "./cg";
import { lastCloseBefore, sessionAt } from "./session";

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

/** Run async work over a list with limited concurrency. */
export async function pool<T, R>(items: T[], n: number, fn: (x: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(n, items.length) }, async () => {
      while (i < items.length) {
        const k = i++;
        out[k] = await fn(items[k]);
      }
    }),
  );
  return out;
}

export function solanaTokensOf(rwa: Rwa, markets: Map<string, CoinMarket>): SolToken[] {
  return (rwa.tokens || [])
    .filter((t) => t.platforms?.solana)
    .map((t) => {
      const m = markets.get(t.id);
      return {
        coinId: t.id,
        symbol: t.symbol.toUpperCase(),
        issuer: t.issuer_details?.name || "Unknown issuer",
        mint: t.platforms.solana,
        priceUsd: m?.current_price ?? null,
        volumeUsd: m?.total_volume ?? null,
        change24h: m?.price_change_percentage_24h ?? null,
        image: m?.image,
      };
    })
    .sort((a, b) => (b.volumeUsd ?? 0) - (a.volumeUsd ?? 0));
}

export async function loadAssets(assets: Asset[] = ASSETS) {
  const rwas = await pool(assets, 3, async (a) => {
    try {
      return await getRwa(a.id);
    } catch {
      return null;
    }
  });
  const ids = rwas.flatMap((r) => (r?.tokens || []).filter((t) => t.platforms?.solana).map((t) => t.id));
  const markets = new Map((await getCoinMarkets([...new Set(ids)]).catch(() => [])).map((m) => [m.id, m]));
  return assets.map((a, i) => {
    const rwa = rwas[i];
    return { asset: a, rwa, solTokens: rwa ? solanaTokensOf(rwa, markets) : [] };
  });
}

/** Price at the last US close and the move since then, from hourly prices. */
export function sinceClose(prices: [number, number][], now = Date.now()) {
  if (!prices.length) return null;
  const closeAt = lastCloseBefore(now);
  let ref: [number, number] | null = null;
  for (const p of prices) if (p[0] <= closeAt + 5 * 60000) ref = p;
  const last = prices[prices.length - 1];
  if (!ref) return null;
  return { closeAt, closePrice: ref[1], lastPrice: last[1], changePct: (last[1] / ref[1] - 1) * 100 };
}

export async function hourlyFor(coinId: string, days = 7) {
  try {
    const h = await getHourly(coinId, days);
    return h.prices;
  } catch {
    return [];
  }
}

export function tagSessions(prices: [number, number][]) {
  return prices.map(([t, p]) => ({ t, p, s: sessionAt(t) }));
}
