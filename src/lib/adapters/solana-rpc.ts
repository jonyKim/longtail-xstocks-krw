// Solana JSON-RPC adapter: onchain reads only (mint decimals, wallet balances). Nothing is signed here.
import "server-only";
import { sleep } from "../async";
import { cached } from "../cache";
import { TTL_S, UPSTREAM_TIMEOUT_MS } from "../config";
import type { ChainReader, Holding } from "../ports";

const RPC_URL = process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com";
const TOKEN_PROGRAM = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";
/** xStocks are Token-2022. */
const TOKEN_2022_PROGRAM = "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb";
const MAX_ATTEMPTS = 3;
const RETRY_BACKOFF_MS = 1_500;
/** getMultipleAccounts accepts at most this many keys. */
const ACCOUNTS_PER_CALL = 100;

async function callOnce<T>(method: string, params: unknown[]): Promise<T> {
  const r = await fetch(RPC_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    cache: "no-store",
    signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
  });
  if (!r.ok) throw new Error(`Solana RPC ${r.status}`);
  const j = (await r.json()) as { result?: T; error?: { message: string } };
  if (j.error) throw new Error(`Solana RPC: ${j.error.message}`);
  return j.result as T;
}

/** The public RPC rate-limits bursts; a patient retry is usually enough. */
async function call<T>(method: string, params: unknown[]): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await callOnce<T>(method, params);
    } catch (e) {
      if (attempt >= MAX_ATTEMPTS) throw e;
      await sleep(RETRY_BACKOFF_MS * attempt);
    }
  }
}

type ParsedMint = { data?: { parsed?: { info?: { decimals?: number } } } } | null;
type ParsedTokenAccounts = {
  value: { account: { data: { parsed: { info: { mint: string; tokenAmount: { uiAmount: number | null } } } } } }[];
};

export const solanaRpc: ChainReader = {
  /** Read from the mint accounts; decimals never change, so they are cached for a day. */
  getTokenDecimals(mints): Promise<Record<string, number>> {
    const wanted = [...new Set(mints.filter(Boolean))].sort();
    return cached(`sol:decimals:${wanted.join(",")}`, TTL_S.decimals * 1000, async () => {
      const out: Record<string, number> = {};
      for (let i = 0; i < wanted.length; i += ACCOUNTS_PER_CALL) {
        const chunk = wanted.slice(i, i + ACCOUNTS_PER_CALL);
        const res = await call<{ value: ParsedMint[] }>("getMultipleAccounts", [chunk, { encoding: "jsonParsed" }]);
        res.value.forEach((acc, j) => {
          const d = acc?.data?.parsed?.info?.decimals;
          if (typeof d === "number") out[chunk[j]] = d;
        });
      }
      return out;
    });
  },

  getTokenHoldings(owner): Promise<Holding[]> {
    return cached(`sol:wallet:${owner}`, TTL_S.wallet * 1000, async () => {
      const all: Holding[] = [];
      for (const programId of [TOKEN_PROGRAM, TOKEN_2022_PROGRAM]) {
        const res = await call<ParsedTokenAccounts>("getTokenAccountsByOwner", [owner, { programId }, { encoding: "jsonParsed" }]);
        for (const v of res.value) {
          const info = v.account.data.parsed.info;
          const amount = info.tokenAmount.uiAmount ?? 0;
          if (amount > 0) all.push({ mint: info.mint, amount });
        }
      }
      return all;
    });
  },
};
