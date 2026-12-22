// Solana JSON-RPC adapter: onchain reads only (mint decimals and multipliers, wallet balances). Nothing is signed here.
import "server-only";
import { sleep } from "../async";
import { cached } from "../cache";
import { TTL_S, UPSTREAM_TIMEOUT_MS } from "../config";
import type { ChainReader, Holding, MintInfo } from "../ports";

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

type ParsedMintInfo = { decimals?: number; extensions?: { extension: string; state?: unknown }[] };
type ParsedMint = { data?: { parsed?: { info?: ParsedMintInfo } } } | null;
/** The RPC returns multipliers as strings. */
type ScaledUiAmountState = { multiplier?: string | number; newMultiplier?: string | number; newMultiplierEffectiveTimestamp?: string | number };
type ParsedTokenAccounts = {
  value: { account: { data: { parsed: { info: { mint: string; tokenAmount: { uiAmount: number | null } } } } } }[];
};

const SCALED_UI_AMOUNT = "scaledUiAmountConfig";

/** Decimals plus the scaled-UI-amount multiplier, if the mint has one. Exported for tests. */
export function mintInfo(info: ParsedMintInfo | undefined): MintInfo | null {
  if (typeof info?.decimals !== "number") return null;
  const ext = info.extensions?.find((e) => e.extension === SCALED_UI_AMOUNT);
  if (!ext) return { decimals: info.decimals, uiScale: null };
  const s = (ext.state ?? {}) as ScaledUiAmountState;
  const uiScale = {
    multiplier: Number(s.multiplier),
    newMultiplier: Number(s.newMultiplier),
    newMultiplierAt: Number(s.newMultiplierEffectiveTimestamp),
  };
  // A multiplier we cannot read would silently misstate the gap, so the token is left out and shows as unquotable.
  if (!(uiScale.multiplier > 0 && uiScale.newMultiplier > 0 && uiScale.newMultiplierAt >= 0)) return null;
  return { decimals: info.decimals, uiScale };
}

export const solanaRpc: ChainReader = {
  /** Read from the mint accounts. The multiplier changes with dividends (announced ahead with a switch time), so an hour of cache is safe. */
  getMintInfo(mints): Promise<Record<string, MintInfo>> {
    const wanted = [...new Set(mints.filter(Boolean))].sort();
    return cached(`sol:mint:${wanted.join(",")}`, TTL_S.mintInfo * 1000, async () => {
      const out: Record<string, MintInfo> = {};
      for (let i = 0; i < wanted.length; i += ACCOUNTS_PER_CALL) {
        const chunk = wanted.slice(i, i + ACCOUNTS_PER_CALL);
        const res = await call<{ value: ParsedMint[] }>("getMultipleAccounts", [chunk, { encoding: "jsonParsed" }]);
        res.value.forEach((acc, j) => {
          const info = mintInfo(acc?.data?.parsed?.info);
          if (info) out[chunk[j]] = info;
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
