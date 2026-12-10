// Bamjang MCP server: lets an AI assistant (Claude, ChatGPT, Cursor...) use Bamjang's answers.
// Read-only by design. Tools return data and a Jupiter link; the person signs any swap in their own wallet.
// Connect a client to https://<your deployment>/api/mcp (Streamable HTTP).
import { createMcpHandler } from "mcp-handler";
import { NextRequest } from "next/server";
import { z } from "zod";
import { ASSETS } from "@/lib/assets";
import { answerParts, verdict } from "@/lib/verdict";
import { GET as marketGET } from "../market/route";
import { GET as quoteGET } from "../quote/route";
import { GET as walletGET } from "../wallet/[address]/route";

const readOnly = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true };
const lang = z.enum(["en", "ko"]).default("en").describe("Language of the summary sentence: en or ko");

function findAsset(q: string) {
  const s = q.trim().toLowerCase();
  return ASSETS.find((a) => a.id === s || a.ticker.toLowerCase() === s || a.name.toLowerCase() === s || a.nameKo === q.trim());
}

const json = async (res: Response) => ({ ok: res.ok, body: ((await res.json().catch(() => ({}))) ?? {}) as Record<string, unknown> });
const text = (summary: string, data: unknown) => ({
  content: [
    { type: "text" as const, text: summary },
    { type: "text" as const, text: JSON.stringify(data) },
  ],
});
const fail = (msg: string) => ({ content: [{ type: "text" as const, text: msg }], isError: true });
const SAFETY =
  "Bamjang is information only and never holds funds or signs. To buy, the person opens the link and signs in their own wallet.";

const handler = createMcpHandler(
  (server) => {
    server.registerTool(
      "get_watchlist_krw",
      {
        title: "US stocks after the bell, in won",
        description:
          "Tokenized US stocks and ETFs on Solana (NVDA, TSLA, AAPL, GOOGL, MSFT, AMZN, META, PLTR, MSTR, COIN, CRCL, SPY, QQQ) priced in Korean won, " +
          "with the move since the last US market close and whether Wall Street is open now. Data by CoinGecko API.",
        inputSchema: z.object({}),
        annotations: readOnly,
      },
      async () => {
        const { ok, body } = await json(await marketGET());
        if (!ok) return fail(String(body.error ?? "Market data failed"));
        const rate = body.krwPerUsd as number | null;
        type A = { ticker: string; nameKo: string; fairUsd: number | null; sinceClose: { changePct: number } | null };
        const rows = (body.assets as A[]).map((a) => ({
          ticker: a.ticker,
          nameKo: a.nameKo,
          priceKrw: a.fairUsd && rate ? Math.round(a.fairUsd * rate) : null,
          priceUsd: a.fairUsd,
          sinceUsClosePct: a.sinceClose ? Number(a.sinceClose.changePct.toFixed(2)) : null,
        }));
        const m = body.market as { kind: string };
        const summary = `Wall Street is ${m.kind === "open" ? "open" : "closed"}. USD/KRW ${rate ? rate.toFixed(1) : "n/a"}. ` +
          rows
            .map((r) => `${r.ticker} ${r.priceKrw ? "₩" + r.priceKrw.toLocaleString("en-US") : "price n/a"}` +
              (r.sinceUsClosePct != null ? ` (${r.sinceUsClosePct > 0 ? "+" : ""}${r.sinceUsClosePct}% since US close)` : ""))
            .join("; ") +
          ". Data by CoinGecko API.";
        return text(summary, { market: body.market, krwPerUsd: rate, assets: rows, source: "Data by CoinGecko API" });
      },
    );

    server.registerTool(
      "compare_best_fill",
      {
        title: "Where does my won buy the most?",
        description:
          "For a won amount and a US stock, gets a live Jupiter quote for every Solana token of that stock (xStocks, Ondo, Backpack, Securitize...) " +
          "and returns how many shares each gives, the real price per share, the gap to CoinGecko's fair price, the best place to buy, " +
          "and a Jupiter link the person can open to swap themselves. " + SAFETY,
        inputSchema: z.object({
          stock: z.string().describe("Ticker, name or Korean name, e.g. NVDA, Tesla, 엔비디아"),
          krw_amount: z.number().int().min(10_000).max(5_000_000_000).describe("Amount in Korean won, e.g. 1000000"),
          lang,
        }),
        annotations: readOnly,
      },
      async ({ stock, krw_amount, lang }) => {
        const asset = findAsset(stock);
        if (!asset) return fail(`Unknown stock "${stock}". Try one of: ${ASSETS.map((a) => a.ticker).join(", ")}.`);
        const req = new NextRequest(`http://bamjang.local/api/quote?asset=${asset.id}&krw=${krw_amount}`);
        const { ok, body } = await json(await quoteGET(req));
        if (!ok) return fail(String(body.error ?? "Quote failed"));
        type R = { symbol: string; issuer: string; mint: string; routable: boolean; shares?: number; effectivePriceUsd?: number; vsFairPct?: number | null };
        const results = body.results as R[];
        const best = results.find((r) => r.mint === body.best);
        const rate = body.krwPerUsd as number;
        const tokens = results.map((r) => ({
          token: r.symbol,
          issuer: r.issuer,
          buyableOnJupiter: r.routable,
          shares: r.shares ?? null,
          pricePerShareKrw: r.effectivePriceUsd ? Math.round(r.effectivePriceUsd * rate) : null,
          vsFairPct: r.vsFairPct != null ? Number(r.vsFairPct.toFixed(2)) : null,
        }));
        if (!best || best.shares == null || best.vsFairPct == null)
          return text(
            tokens.some((t) => t.buyableOnJupiter)
              ? `No ${asset.ticker} token is recommended right now: quotes exist, but trading volume data is missing or too thin to trust. See tokens below.`
              : `No Solana token of ${asset.ticker} can be bought with ₩${krw_amount.toLocaleString("en-US")} on Jupiter right now.`,
            { tokens },
          );
        const a = answerParts(lang, { krw: krw_amount, ticker: asset.ticker, shares: best.shares, vsFairPct: best.vsFairPct, issuer: best.issuer });
        const sentence = `${a.lead}${a.shares}${a.mid}${a.verdict} ${a.where}`;
        const jupiterUrl = `https://jup.ag/swap/USDC-${best.mint}`;
        return text(`${sentence}\nOpen in Jupiter (the person signs): ${jupiterUrl}\n${SAFETY}`, {
          stock: asset.ticker,
          krwAmount: krw_amount,
          usdcAmount: body.usdAmount,
          fairPriceKrw: body.fairUsd ? Math.round((body.fairUsd as number) * rate) : null,
          verdict: verdict(best.vsFairPct),
          best: { token: best.symbol, issuer: best.issuer, mint: best.mint, shares: best.shares, vsFairPct: Number(best.vsFairPct.toFixed(2)) },
          jupiterUrl,
          tokens,
          seeAlso: `https://longtail-xstocks-krw.vercel.app/stock/${asset.id}`,
        });
      },
    );

    server.registerTool(
      "get_wallet_overnight",
      {
        title: "My tokenized US stocks, overnight",
        description:
          "Reads a Solana wallet's tokenized US stock balances (read-only, public data) and values them in won, " +
          "with how much each moved since the last US market close.",
        inputSchema: z.object({ address: z.string().describe("A Solana wallet address (public key)") }),
        annotations: readOnly,
      },
      async ({ address }) => {
        const { ok, body } = await json(await walletGET(new Request("http://bamjang.local"), { params: Promise.resolve({ address }) }));
        if (!ok) return fail(String(body.error ?? "Wallet lookup failed"));
        const rate = body.krwPerUsd as number;
        type P = { ticker: string; symbol: string; issuer: string; amount: number; valueUsd: number; sinceClosePct: number | null };
        const positions = (body.positions as P[]).map((p) => ({
          ticker: p.ticker, token: p.symbol, issuer: p.issuer, amount: p.amount,
          valueKrw: Math.round(p.valueUsd * rate), sinceUsClosePct: p.sinceClosePct != null ? Number(p.sinceClosePct.toFixed(2)) : null,
        }));
        const total = Math.round((body.totalUsd as number) * rate);
        const overnight = body.sinceCloseUsd != null ? Math.round((body.sinceCloseUsd as number) * rate) : null;
        const summary = positions.length
          ? `${positions.length} tokenized US stock positions worth ₩${total.toLocaleString("en-US")}` +
            (overnight != null ? `, ${overnight >= 0 ? "+" : "−"}₩${Math.abs(overnight).toLocaleString("en-US")} since Wall Street closed.` : ".")
          : "No tokenized US stocks tracked by Bamjang in this wallet.";
        return text(summary, { address, totalKrw: total, sinceUsCloseKrw: overnight, positions });
      },
    );
  },
  { serverInfo: { name: "bamjang", version: "0.1.0" } },
);

export { handler as GET, handler as POST, handler as DELETE };
export const maxDuration = 60;
