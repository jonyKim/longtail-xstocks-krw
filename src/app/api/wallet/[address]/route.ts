import { NextResponse } from "next/server";
import { guarded } from "@/lib/guard";
import { getWalletOvernight } from "@/lib/services/wallet";

// Read-only: tokenized US stocks held by a Solana wallet, valued in won.
export const GET = guarded(async (_req: Request, { params }: { params: Promise<{ address: string }> }) =>
  NextResponse.json(await getWalletOvernight((await params).address), { headers: { "cache-control": "private, max-age=15" } }),
);
