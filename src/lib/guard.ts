// Wraps a route handler: known errors keep their status, anything else (CoinGecko, Jupiter or
// Solana RPC failing) becomes a JSON 502 instead of an empty 500 that clients cannot read.
import { NextResponse } from "next/server";
import { AppError } from "./errors";

export const UPSTREAM_ERROR = "Live data is temporarily unavailable. Please try again shortly.";

/** The message a caller may see for any thrown value. */
export const publicMessage = (e: unknown) => (e instanceof AppError ? e.message : UPSTREAM_ERROR);

export function guarded<A extends unknown[]>(handler: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try {
      return await handler(...args);
    } catch (e) {
      const headers = { "cache-control": "no-store" };
      if (e instanceof AppError) return NextResponse.json({ error: e.message }, { status: e.status, headers });
      console.error("[bamjang] upstream failure:", e);
      return NextResponse.json({ error: UPSTREAM_ERROR }, { status: 502, headers });
    }
  };
}
