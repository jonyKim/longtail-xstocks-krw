import { NextResponse, type NextRequest } from "next/server";
import { KRW_AMOUNT } from "@/lib/config";
import { guarded } from "@/lib/guard";
import { getBestFill } from "@/lib/services/best-fill";

export const GET = guarded(async (req: NextRequest) => {
  const q = req.nextUrl.searchParams;
  const body = await getBestFill(q.get("asset") ?? "", Number(q.get("krw") || KRW_AMOUNT.default));
  return NextResponse.json(body, { headers: { "cache-control": "public, s-maxage=15, stale-while-revalidate=30" } });
});
