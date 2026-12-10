import { NextResponse, type NextRequest } from "next/server";
import { assetById, USDC_MINT } from "@/lib/assets";
import { getKrwRate } from "@/lib/cg";
import { loadAssets } from "@/lib/data";
import { getDecimals, getQuote } from "@/lib/solana";
import { guarded } from "@/lib/guard";

const MIN_ACTIVE_VOLUME_USD = 10_000;

// "If I spend ₩X on this stock right now, which Solana token gives me the most, and what does it really cost?"
async function get(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("asset") || "";
  const krwAmount = Number(req.nextUrl.searchParams.get("krw") || "1000000");
  const asset = assetById(id);
  if (!asset) return NextResponse.json({ error: "Unknown asset" }, { status: 404 });
  if (!Number.isFinite(krwAmount) || krwAmount < 10000 || krwAmount > 5_000_000_000)
    return NextResponse.json({ error: "Amount must be between ₩10,000 and ₩5,000,000,000" }, { status: 400 });

  const [[row], krwPerUsd] = await Promise.all([loadAssets([asset]), getKrwRate()]);
  // No token list means CoinGecko could not be reached (e.g. rate limited): say so instead of "no route".
  if (!row.rwa) throw new Error(`No CoinGecko data for ${asset.id}`);
  const usd = krwAmount / krwPerUsd;
  const fair = row.rwa?.tokenized_market_data?.current_price ?? null;
  const tokens = row.solTokens.slice(0, 6);
  const decimals = await getDecimals(tokens.map((t) => t.mint)).catch(() => ({}) as Record<string, number>);
  const usdcRaw = BigInt(Math.round(usd * 1e6));

  const results = await Promise.all(
    tokens.map(async (t) => {
      const dec = decimals[t.mint];
      let q = null;
      let error: string | null = null;
      try {
        q = await getQuote(USDC_MINT, t.mint, usdcRaw);
      } catch (e) {
        error = String((e as Error).message || e);
      }
      if (!q || dec === undefined) {
        return { ...t, routable: false, error: error ?? (dec === undefined ? "Unknown token decimals" : "No route") };
      }
      const shares = Number(q.outAmount) / 10 ** dec;
      const effUsd = usd / shares;
      const vsFairPct = fair ? (effUsd / fair - 1) * 100 : null;
      const vsTokenPct = t.priceUsd ? (effUsd / t.priceUsd - 1) * 100 : null;
      // A gap above 20% usually means a different unit (e.g. a token for a fraction of a share), not a real premium.
      const comparable = vsFairPct !== null && Math.abs(vsFairPct) < 20;
      // Tokens with almost no trading are often permissioned (KYC-gated) or hard to sell later,
      // so we show them but never recommend them as the best place to buy.
      // If volume data is missing (e.g. rate-limited), fall back to the quote itself: a low price impact means a real market.
      const impact = Number(q.priceImpactPct ?? 1) * 100;
      const active = t.volumeUsd == null ? impact < 1 : t.volumeUsd >= MIN_ACTIVE_VOLUME_USD;
      return {
        ...t,
        routable: true,
        shares,
        effectivePriceUsd: effUsd,
        priceImpactPct: Number(q.priceImpactPct) * 100,
        vsFairPct,
        vsTokenPct,
        comparable,
        active,
        route: q.routePlan.map((r) => r.swapInfo.label).filter(Boolean),
      };
    }),
  );

  const ranked = results
    .filter((r) => r.routable && "comparable" in r && r.comparable && r.active)
    .sort((a, b) => ("effectivePriceUsd" in a && "effectivePriceUsd" in b ? a.effectivePriceUsd - b.effectivePriceUsd : 0));
  const best = ranked[0] ?? null;

  return NextResponse.json({
    updatedAt: Date.now(),
    asset,
    krwAmount,
    krwPerUsd,
    usdAmount: usd,
    fairUsd: fair,
    best: best ? best.mint : null,
    results,
  }, { headers: { "cache-control": "public, s-maxage=15, stale-while-revalidate=60" } });
}

export const GET = guarded(get);
