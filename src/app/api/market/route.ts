import { NextResponse } from "next/server";
import { guarded } from "@/lib/guard";
import { getMarket } from "@/lib/services/market";

export const GET = guarded(async () => {
  const body = await getMarket();
  const complete = body.krwPerUsd !== null && !body.partial;
  return NextResponse.json(body, {
    headers: { "cache-control": complete ? "public, s-maxage=30, stale-while-revalidate=300" : "no-store" },
  });
});
