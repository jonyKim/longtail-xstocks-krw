// Solana onchain reads (public RPC) and Jupiter swap quotes. Read-only: nothing is signed here.
import { cached } from "./cache";

const RPC = process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com";
// lite-api.jup.ag is being phased out by Jupiter. With a (free) JUPITER_API_KEY we use api.jup.ag instead.
const JUP_KEY = process.env.JUPITER_API_KEY || "";
const JUP = process.env.JUPITER_API_URL || (JUP_KEY ? "https://api.jup.ag" : "https://lite-api.jup.ag");
const TIMEOUT_MS = 15_000;

export const TOKEN_PROGRAM = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";
export const TOKEN_2022_PROGRAM = "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb";

async function rpc<T>(method: string, params: unknown[], attempt = 0): Promise<T> {
  try {
    return await rpcOnce<T>(method, params);
  } catch (e) {
    // The public RPC rate-limits bursts; one patient retry is usually enough.
    if (attempt < 2) {
      await new Promise((res) => setTimeout(res, 1500 * (attempt + 1)));
      return rpc<T>(method, params, attempt + 1);
    }
    throw e;
  }
}

async function rpcOnce<T>(method: string, params: unknown[]): Promise<T> {
  const r = await fetch(RPC, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!r.ok) throw new Error(`Solana RPC ${r.status}`);
  const j = (await r.json()) as { result?: T; error?: { message: string } };
  if (j.error) throw new Error(`Solana RPC: ${j.error.message}`);
  return j.result as T;
}

type ParsedMint = { data: { parsed: { info: { decimals: number; supply: string } } }; owner: string } | null;

/** Decimals for each mint (read from the mint accounts, cached for a day). */
export async function getDecimals(mints: string[]): Promise<Record<string, number>> {
  const out: Record<string, number> = {};
  const missing = mints.filter((m) => m);
  const key = "decimals:" + [...missing].sort().join(",");
  return cached(key, 24 * 3600 * 1000, async () => {
    for (let i = 0; i < missing.length; i += 100) {
      const chunk = missing.slice(i, i + 100);
      const res = await rpc<{ value: ParsedMint[] }>("getMultipleAccounts", [chunk, { encoding: "jsonParsed" }]);
      res.value.forEach((acc, j) => {
        const d = acc?.data?.parsed?.info?.decimals;
        if (typeof d === "number") out[chunk[j]] = d;
      });
    }
    return out;
  });
}

export type Holding = { mint: string; amount: number };

/** Every SPL and Token-2022 balance a wallet holds (xStocks are Token-2022). */
export async function getWalletTokens(owner: string): Promise<Holding[]> {
  return cached(`wallet:${owner}`, 30 * 1000, async () => {
    const all: Holding[] = [];
    for (const programId of [TOKEN_PROGRAM, TOKEN_2022_PROGRAM]) {
      const res = await rpc<{
        value: { account: { data: { parsed: { info: { mint: string; tokenAmount: { uiAmount: number | null } } } } } }[];
      }>("getTokenAccountsByOwner", [owner, { programId }, { encoding: "jsonParsed" }]);
      for (const v of res.value) {
        const info = v.account.data.parsed.info;
        const amt = info.tokenAmount.uiAmount ?? 0;
        if (amt > 0) all.push({ mint: info.mint, amount: amt });
      }
    }
    return all;
  });
}

export type JupQuote = {
  inAmount: string;
  outAmount: string;
  priceImpactPct: string;
  routePlan: { swapInfo: { label?: string } }[];
};

/** Live Jupiter quote: how many output tokens a given raw input amount buys right now. */
export async function getQuote(inputMint: string, outputMint: string, rawAmount: bigint): Promise<JupQuote | null> {
  const qs = new URLSearchParams({
    inputMint,
    outputMint,
    amount: rawAmount.toString(),
    slippageBps: "50",
    swapMode: "ExactIn",
  });
  return cached(`jup:${qs}`, 15 * 1000, async () => {
    const r = await fetch(`${JUP}/swap/v1/quote?${qs}`, {
      headers: JUP_KEY ? { "x-api-key": JUP_KEY } : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (r.status === 400 || r.status === 404) return null; // no route
    if (!r.ok) throw new Error(`Jupiter ${r.status}`);
    return (await r.json()) as JupQuote;
  });
}

export { isSolAddress } from "./address";
