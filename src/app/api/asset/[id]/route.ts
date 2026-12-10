import { NextResponse } from "next/server";
import { guarded } from "@/lib/guard";
import { getAssetDetail } from "@/lib/services/asset-detail";

export const GET = guarded(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const body = await getAssetDetail((await params).id);
  return NextResponse.json(body, {
    headers: { "cache-control": body.krwPerUsd !== null ? "public, s-maxage=60, stale-while-revalidate=600" : "no-store" },
  });
});
