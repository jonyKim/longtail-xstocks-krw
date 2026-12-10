import { NextResponse } from "next/server";
import { getKrwRate } from "@/lib/cg";
import { hourlyFor, loadAssets, pool, sinceClose } from "@/lib/data";
import { getWalletTokens, isSolAddress } from "@/lib/solana";
import { guarded } from "@/lib/guard";

// Read-only: tokenized US stocks held by a Solana wallet, valued in won.
async function get(_req: Request, { params }: { params: Promise<{ address: string }> }) {
  const { address } = await params;
  if (!isSolAddress(address)) return NextResponse.json({ error: "Not a Solana address" }, { status: 400 });
  const [rows, holdings, krwPerUsd] = await Promise.all([loadAssets(), getWalletTokens(address), getKrwRate()]);
  const byMint = new Map(
    rows.flatMap((r) => r.solTokens.map((t) => [t.mint, { asset: r.asset, token: t, fair: r.rwa?.tokenized_market_data?.current_price ?? null }] as const)),
  );
  const positions = holdings
    .filter((h) => byMint.has(h.mint))
    .map((h) => {
      const m = byMint.get(h.mint)!;
      const price = m.token.priceUsd ?? m.fair ?? 0;
      return {
        ticker: m.asset.ticker,
        assetId: m.asset.id,
        name: m.asset.name,
        nameKo: m.asset.nameKo,
        symbol: m.token.symbol,
        issuer: m.token.issuer,
        mint: h.mint,
        amount: h.amount,
        priceUsd: price,
        valueUsd: price * h.amount,
        change24h: m.token.change24h,
      };
    })
    .sort((a, b) => b.valueUsd - a.valueUsd);
  // "While you slept / while Wall Street was closed": how much each holding moved since the last US close.
  const overnight = await pool(positions.slice(0, 10), 3, async (p) => {
    const coinId = byMint.get(p.mint)!.token.coinId;
    const sc = sinceClose(await hourlyFor(coinId, 3));
    return sc ? { pct: sc.changePct, usd: p.amount * (sc.lastPrice - sc.closePrice) } : null;
  });
  const withOvernight = positions.map((p, i) => ({
    ...p,
    sinceClosePct: overnight[i]?.pct ?? null,
    sinceCloseUsd: overnight[i]?.usd ?? null,
  }));
  const totalUsd = positions.reduce((s, p) => s + p.valueUsd, 0);
  const known = overnight.filter(Boolean) as { usd: number }[];
  const sinceCloseUsd = known.length ? known.reduce((s, o) => s + o.usd, 0) : null;
  return NextResponse.json({
    updatedAt: Date.now(),
    address,
    krwPerUsd,
    totalUsd,
    sinceCloseUsd,
    positions: withOvernight,
    otherTokens: holdings.length - positions.length,
  });
}

export const GET = guarded(get);
