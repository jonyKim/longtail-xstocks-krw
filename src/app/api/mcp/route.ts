// Bamjang MCP server: lets an AI assistant (Claude, ChatGPT, Cursor...) use Bamjang's answers.
// Read-only by design. Tools return data and a Jupiter link; the person signs any swap in their own wallet.
// Connect a client to https://<your deployment>/api/mcp (Streamable HTTP).
// The tools call the same services as the web API, so both always give the same answer.
import { createMcpHandler } from "mcp-handler";
import { z } from "zod";
import { ASSETS } from "@/lib/assets";
import { jupiterSwapUrl, KRW_AMOUNT, SITE_URL } from "@/lib/config";
import { isRoutable } from "@/lib/domain/best-fill";
import { publicMessage } from "@/lib/guard";
import { LANGS } from "@/lib/i18n";
import { getBestFill } from "@/lib/services/best-fill";
import { getMarket } from "@/lib/services/market";
import { getWalletOvernight } from "@/lib/services/wallet";
import { answerParts, verdict } from "@/lib/verdict";

const SERVER = { name: "bamjang", version: "0.1.0" };
const ATTRIBUTION = "Data by CoinGecko API";
const SAFETY =
  "Bamjang is information only and never holds funds or signs. To buy, the person opens the link and signs in their own wallet.";
const TICKERS = ASSETS.map((a) => a.ticker).join(", ");

const readOnly = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true };
const lang = z.enum(LANGS).default("en").describe("Language of the summary sentence: en or ko");

function findAsset(q: string) {
  const exact = q.trim();
  const s = exact.toLowerCase();
  return ASSETS.find((a) => a.id === s || a.ticker.toLowerCase() === s || a.name.toLowerCase() === s || a.nameKo === exact);
}

const won = (n: number) => `₩${n.toLocaleString("en-US")}`;
const round2 = (n: number) => Number(n.toFixed(2));
const text = (summary: string, data: unknown) => ({
  content: [
    { type: "text" as const, text: summary },
    { type: "text" as const, text: JSON.stringify(data) },
  ],
});
const fail = (msg: string) => ({ content: [{ type: "text" as const, text: msg }], isError: true });

type ToolResult = ReturnType<typeof text> | ReturnType<typeof fail>;
/** A failing data source becomes a readable tool error instead of a protocol error. */
const safely = <A>(run: (args: A) => Promise<ToolResult>) => async (args: A): Promise<ToolResult> => {
  try {
    return await run(args);
  } catch (e) {
    return fail(publicMessage(e));
  }
};

const handler = createMcpHandler(
  (server) => {
    server.registerTool(
      "get_watchlist_krw",
      {
        title: "US stocks after the bell, in won",
        description:
          `Tokenized US stocks and ETFs on Solana (${TICKERS}) priced in Korean won, ` +
          `with the move since the last US market close and whether the US regular session is open now. ${ATTRIBUTION}.`,
        inputSchema: z.object({}),
        annotations: readOnly,
      },
      safely(async () => {
        const m = await getMarket();
        const rate = m.krwPerUsd;
        const rows = m.assets.map((a) => ({
          ticker: a.ticker,
          nameKo: a.nameKo,
          priceKrw: a.fairUsd && rate ? Math.round(a.fairUsd * rate) : null,
          priceUsd: a.fairUsd,
          sinceUsClosePct: a.sinceClose ? round2(a.sinceClose.changePct) : null,
        }));
        const summary =
          `US trading window: ${
            { regular: "regular session (deep liquidity)", extended: "extended/overnight hours (thin liquidity)", break: "daily break", closed: "closed (weekend or holiday; tokens still trade)" }[m.market.window]
          }. USD/KRW ${rate ? rate.toFixed(1) : "n/a"}. ` +
          rows
            .map(
              (r) =>
                `${r.ticker} ${r.priceKrw ? won(r.priceKrw) : "price n/a"}` +
                (r.sinceUsClosePct != null ? ` (${r.sinceUsClosePct > 0 ? "+" : ""}${r.sinceUsClosePct}% since US close)` : ""),
            )
            .join("; ") +
          `. ${ATTRIBUTION}.`;
        return text(summary, { market: m.market, krwPerUsd: rate, assets: rows, source: ATTRIBUTION });
      }),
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
          krw_amount: z.number().int().min(KRW_AMOUNT.min).max(KRW_AMOUNT.max).describe(`Amount in Korean won, e.g. ${KRW_AMOUNT.default}`),
          lang,
        }),
        annotations: readOnly,
      },
      safely(async ({ stock, krw_amount, lang }) => {
        const asset = findAsset(stock);
        if (!asset) return fail(`Unknown stock "${stock}". Try one of: ${TICKERS}.`);
        const q = await getBestFill(asset.id, krw_amount);
        const rate = q.krwPerUsd;
        const tokens = q.results.map((r) => ({
          token: r.symbol,
          issuer: r.issuer,
          buyableOnJupiter: r.routable,
          shares: r.routable ? r.shares : null,
          pricePerShareKrw: r.routable ? Math.round(r.effectivePriceUsd * rate) : null,
          vsFairPct: r.routable && r.vsFairPct != null ? round2(r.vsFairPct) : null,
        }));
        const best = q.results.filter(isRoutable).find((r) => r.mint === q.best);
        if (!best || best.vsFairPct == null)
          return text(
            tokens.some((t) => t.buyableOnJupiter)
              ? `No ${asset.ticker} token is recommended right now: quotes exist, but trading volume data is missing or too thin to trust. See tokens below.`
              : `No Solana token of ${asset.ticker} can be bought with ${won(krw_amount)} on Jupiter right now.`,
            { tokens },
          );
        const a = answerParts(lang, { krw: krw_amount, ticker: asset.ticker, shares: best.shares, vsFairPct: best.vsFairPct, issuer: best.issuer });
        const sentence = `${a.lead}${a.shares}${a.mid}${a.verdict} ${a.where}`;
        const jupiterUrl = jupiterSwapUrl(best.mint);
        return text(`${sentence}\nOpen in Jupiter (the person signs): ${jupiterUrl}\n${SAFETY}`, {
          stock: asset.ticker,
          krwAmount: krw_amount,
          usdcAmount: q.usdAmount,
          fairPriceKrw: q.fairUsd ? Math.round(q.fairUsd * rate) : null,
          verdict: verdict(best.vsFairPct),
          best: { token: best.symbol, issuer: best.issuer, mint: best.mint, shares: best.shares, vsFairPct: round2(best.vsFairPct) },
          jupiterUrl,
          tokens,
          seeAlso: `${SITE_URL}/stock/${asset.id}`,
        });
      }),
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
      safely(async ({ address }) => {
        const w = await getWalletOvernight(address);
        const rate = w.krwPerUsd;
        const positions = w.positions.map((p) => ({
          ticker: p.ticker,
          token: p.symbol,
          issuer: p.issuer,
          amount: p.amount,
          valueKrw: Math.round(p.valueUsd * rate),
          sinceUsClosePct: p.sinceClosePct != null ? round2(p.sinceClosePct) : null,
        }));
        const total = Math.round(w.totalUsd * rate);
        const overnight = w.sinceCloseUsd != null ? Math.round(w.sinceCloseUsd * rate) : null;
        const summary = positions.length
          ? `${positions.length} tokenized US stock positions worth ${won(total)}` +
            (overnight != null ? `, ${overnight >= 0 ? "+" : "−"}${won(Math.abs(overnight))} since the last US regular close.` : ".")
          : "No tokenized US stocks tracked by Bamjang in this wallet.";
        const caveat = w.partial ? " Some market data could not be loaded just now, so positions may be missing and the total may be too low." : "";
        return text(summary + caveat, { address, totalKrw: total, sinceUsCloseKrw: overnight, partial: w.partial, positions });
      }),
    );
  },
  { serverInfo: SERVER },
);

export { handler as GET, handler as POST, handler as DELETE };
export const maxDuration = 60; // seconds; Next.js needs a literal here
