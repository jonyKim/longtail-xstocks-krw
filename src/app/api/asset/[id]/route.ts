import { NextResponse } from "next/server";
import { assetById } from "@/lib/assets";
import { getKrwRate, getSolPools, hasKey } from "@/lib/cg";
import { hourlyFor, loadAssets, sinceClose, tagSessions } from "@/lib/data";
import { marketStatus } from "@/lib/session";
import { guarded } from "@/lib/guard";

async function get(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const asset = assetById(id);
  if (!asset) return NextResponse.json({ error: "Unknown asset" }, { status: 404 });
  const [[row], krw] = await Promise.all([loadAssets([asset]), getKrwRate().catch(() => null)]);
  const top = row.solTokens[0];
  const prices = top ? await hourlyFor(top.coinId, 7) : [];
  // Pools need an API key (onchain endpoints); without one we just skip this section.
  const pools = top
    ? await getSolPools(top.mint)
        .then((p) =>
          p.data.slice(0, 5).map((x) => ({
            name: x.attributes.name,
            address: x.attributes.address,
            dex: x.relationships?.dex?.data?.id ?? null,
            liquidityUsd: Number(x.attributes.reserve_in_usd),
            volume24hUsd: Number(x.attributes.volume_usd.h24),
          })),
        )
        .catch(() => null)
    : null;
  return NextResponse.json({
    updatedAt: Date.now(),
    krwPerUsd: krw,
    market: marketStatus(),
    keyed: hasKey(),
    asset: { ...asset, image: row.rwa?.image?.small ?? null },
    fairUsd: row.rwa?.tokenized_market_data?.current_price ?? null,
    change24h: row.rwa?.tokenized_market_data?.price_change_percentage_24h ?? null,
    solanaTokens: row.solTokens,
    chart: { coinId: top?.coinId ?? null, points: tagSessions(prices) },
    sinceClose: sinceClose(prices),
    pools,
  }, { headers: { "cache-control": krw ? "public, s-maxage=60, stale-while-revalidate=600" : "no-store" } });
}

export const GET = guarded(get);
