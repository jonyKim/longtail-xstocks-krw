// Composition root: the one place that decides which provider backs each port.
import "server-only";
import { coingecko } from "./adapters/coingecko";
import { jupiter } from "./adapters/jupiter";
import { solanaRpc } from "./adapters/solana-rpc";
import type { ChainReader, MarketDataSource, QuoteSource } from "./ports";

export const marketData: MarketDataSource = coingecko;
export const quotes: QuoteSource = jupiter;
export const chain: ChainReader = solanaRpc;
