import { NextResponse } from "next/server";
import { getKrwRate, hasKey } from "@/lib/cg";
import { hourlyFor, loadAssets, pool, sinceClose } from "@/lib/data";
import { marketStatus } from "@/lib/session";
import { guarded } from "@/lib/guard";

async function get() {
  const [rows, krw] = await Promise.all([loadAssets(), getKrwRate().catch(() => null)]);
  const closes = await pool(rows, 2, async (r) => {
    const top = r.solTokens[0];
    if (!top) return null;
    return sinceClose(await hourlyFor(top.coinId, 3));
  });
  return NextResponse.json({
    updatedAt: Date.now(),
    krwPerUsd: krw,
    market: marketStatus(),
    keyed: hasKey(),
    assets: rows.map((r, i) => ({
      ...r.asset,
      image: r.rwa?.image?.small ?? null,
      fairUsd: r.rwa?.tokenized_market_data?.current_price ?? null,
      change24h: r.rwa?.tokenized_market_data?.price_change_percentage_24h ?? null,
      solanaTokens: r.solTokens.length,
      topToken: r.solTokens[0] ?? null,
      sinceClose: closes[i],
    })),
  }, { headers: { "cache-control": krw ? "public, s-maxage=30, stale-while-revalidate=300" : "no-store" } });
}

export const GET = guarded(get);
