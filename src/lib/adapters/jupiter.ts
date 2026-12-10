// Jupiter adapter: live swap quotes. Read-only by design: it asks for a quote and never builds or signs a transaction.
import "server-only";
import { cached } from "../cache";
import { QUOTE_STALE_FACTOR, SLIPPAGE_BPS, TTL_S, UPSTREAM_TIMEOUT_MS } from "../config";
import type { QuoteSource, SwapQuote } from "../ports";

// lite-api.jup.ag is being phased out by Jupiter. With a (free) JUPITER_API_KEY we use api.jup.ag instead.
const KEY = process.env.JUPITER_API_KEY || "";
const BASE = process.env.JUPITER_API_URL || (KEY ? "https://api.jup.ag" : "https://lite-api.jup.ag");
const QUOTE_PATH = "/swap/v1/quote";
const NO_ROUTE_STATUSES = [400, 404];

type QuoteWire = { outAmount: string; priceImpactPct?: string; routePlan?: { swapInfo?: { label?: string } }[] };

export const jupiter: QuoteSource = {
  quoteExactIn(inputMint, outputMint, rawAmount): Promise<SwapQuote | null> {
    const qs = new URLSearchParams({
      inputMint,
      outputMint,
      amount: rawAmount.toString(),
      slippageBps: String(SLIPPAGE_BPS),
      swapMode: "ExactIn",
    });
    return cached(
      `jup:${qs}`,
      TTL_S.quote * 1000,
      async () => {
        const r = await fetch(`${BASE}${QUOTE_PATH}?${qs}`, {
          headers: KEY ? { "x-api-key": KEY } : undefined,
          cache: "no-store",
          signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
        });
        if (NO_ROUTE_STATUSES.includes(r.status)) return null;
        if (!r.ok) throw new Error(`Jupiter ${r.status}`);
        const q = (await r.json()) as QuoteWire;
        const impact = Number(q.priceImpactPct);
        return {
          outAmountRaw: q.outAmount,
          priceImpactPct: q.priceImpactPct != null && Number.isFinite(impact) ? impact * 100 : null,
          route: (q.routePlan ?? []).map((s) => s.swapInfo?.label).filter((l): l is string => Boolean(l)),
        };
      },
      QUOTE_STALE_FACTOR,
    );
  },
};
