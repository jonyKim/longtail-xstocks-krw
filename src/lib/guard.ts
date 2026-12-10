// Wraps a route handler so a failing upstream (CoinGecko, Jupiter, Solana RPC) becomes a JSON 502
// instead of an empty 500 that the browser and MCP clients cannot read.
import { NextResponse } from "next/server";

export const UPSTREAM_ERROR = "Live data is temporarily unavailable. Please try again shortly.";

export function guarded<A extends unknown[]>(handler: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try {
      return await handler(...args);
    } catch (e) {
      console.error("[bamjang] upstream failure:", e);
      return NextResponse.json({ error: UPSTREAM_ERROR }, { status: 502, headers: { "cache-control": "no-store" } });
    }
  };
}
