import { NextResponse } from "next/server";
import { getKrwRate } from "@/lib/cg";
import { loadAssets } from "@/lib/data";
import { getWalletTokens, isSolAddress } from "@/lib/solana";

// Read-only: tokenized US stocks held by a Solana wallet, valued in won.
export async function GET(_req: Request, { params }: { params: Promise<{ address: string }> }) {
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
  const totalUsd = positions.reduce((s, p) => s + p.valueUsd, 0);
  return NextResponse.json({ updatedAt: Date.now(), address, krwPerUsd, totalUsd, positions, otherTokens: holdings.length - positions.length });
}
