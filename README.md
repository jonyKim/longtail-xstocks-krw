# Bamjang (밤장): US stocks after the bell, in won

> **Bamjang** (밤장, *bahm-jahng*) is Korean for **"night market"**: how Koreans talk about trading US stocks at night. Bamjang checks whether the price you'd pay is fair, overnight and on weekends, in won.

**Track:** Consumer Apps · **Hackathon:** Long Tail by CoinGecko API × Superteam (Dec 2026)

Korean retail investors hold a lot of US stocks, but Wall Street's regular session runs while Seoul sleeps. Nasdaq added an overnight session in December 2026, yet it stops on weekends and its spreads widen, while tokenized versions of those stocks (xStocks, Ondo, Backpack, Securitize and more) keep trading 24/7 on Solana, weekends included, in your own wallet.

Bamjang answers three questions a Korean investor actually asks in the evening:

1. **"What is my stock worth right now, in won?"** Live prices of 13 US stocks and ETFs in KRW, with how far each has moved **since Wall Street closed**, and a clock that tells you when the US opens in KST.
2. **"If I spend ₩1,000,000 tonight, where do I get the most shares?"** Every Solana token for the same stock, compared side by side with **live Jupiter quotes**: shares you get, your real price per share, and the gap to the fair price across all issuers. A plain-language verdict (fair / a bit pricey / expensive) and one tap to open the best route in Jupiter.
3. **"How did my portfolio do overnight?"** Connect Phantom (read-only) or paste any address to see your tokenized US stocks in won, and how much they moved since the US close.

Live app: **https://longtail-xstocks-krw.vercel.app** · Demo video: **https://youtu.be/j8VbzU_dEJE**

| Watchlist | Best place to buy | Wallet |
|---|---|---|
| ![Watchlist](docs/watchlist.png) | ![Best fill](docs/best-fill.png) | ![Wallet](docs/wallet.png) |

## How CoinGecko API is used

CoinGecko is the source of every price, every token list and every chart in the app. All calls run on the server (`src/lib/adapters/coingecko.ts`), so the API key never reaches the browser, and responses are cached in memory to stay inside rate limits.

| Feature | Endpoint | What we use it for |
|---|---|---|
| Which tokens exist for each stock | `/rwas/{id}?tokens=true&tokenized_market_data=true` | All issuers of the same stock, each token's Solana mint (`platforms.solana`), and the aggregated "fair" price across issuers |
| Token prices and volume | `/coins/markets?ids=…` | Price, 24h change and 24h volume of every Solana token, in one call |
| Won conversion | `/simple/price?ids=usd-coin&vs_currencies=usd,krw` | Live USD/KRW rate |
| Move since the US close, 7-day chart | `/coins/{id}/market_chart?days=7` | Hourly prices, tagged by US session (regular hours, overnight, weekend) to find the last regular close |
| Where it trades on Solana | `/onchain/networks/solana/tokens/{mint}/pools` | Top pools, liquidity and volume (with an API key) |

Attribution ("Data by CoinGecko API") is shown on every screen.

## How Solana is used

- **Onchain data:** every comparison is about Solana tokens (mints from CoinGecko, decimals and the Token-2022 dividend multiplier read from the mint accounts over Solana RPC with `getMultipleAccounts`).
- **Live execution quotes:** Jupiter (`/swap/v1/quote`) routes USDC into each token across Solana DEXs, so the "best place to buy" is based on what you would actually receive, not a quoted price.
- **Wallet:** Phantom connect (read-only, nothing is signed) or any pasted address. Balances come from Solana RPC `getTokenAccountsByOwner` for both the SPL Token and Token-2022 programs (xStocks are Token-2022).
- **Action:** the best route opens in Jupiter to swap, so the user stays in self-custody.

## Architecture

The browser only talks to our own Next.js API routes. The server calls CoinGecko, Jupiter and Solana RPC, caches the answers (in memory with stale-while-revalidate, plus CDN cache headers on Vercel), and converts everything to won. The API key stays on the server; the app never holds funds or asks for a signature.

The code is layered so each part has one job:

- **Routes and MCP tools** (`src/app/api/*`) only parse input and format output. Both call the same services, so the web app and an AI assistant always get the same answer.
- **Services** (`src/lib/services`) are the use cases: watchlist, stock detail, best fill, wallet.
- **Domain** (`src/lib/domain`, `verdict.ts`, `session.ts`) holds the rules as pure functions, covered by unit tests.
- **Ports and adapters** (`src/lib/ports.ts`, `src/lib/adapters`): the app describes what it needs (market data, swap quotes, chain reads) and one adapter per provider implements it. `src/lib/sources.ts` is the only file that names CoinGecko, Jupiter or Solana RPC as the chosen providers.
- **Config and contract**: every tunable number and shared literal lives in `src/lib/config.ts`; the API response types shared by server, pages and MCP live in `src/lib/types.ts`.

```mermaid
flowchart LR
  subgraph Browser
    W["Watchlist /"]
    S["Stock /stock/id"]
    P["My wallet /wallet"]
    PH["Phantom, read-only"]
  end
  subgraph Server["Next.js API routes (Vercel)"]
    AM["/api/market"]
    AA["/api/asset/id"]
    AQ["/api/quote"]
    AW["/api/wallet/address"]
  end
  subgraph Lib["Services, domain rules, adapters"]
    CG["adapters/coingecko.ts: key, TTL cache"]
    SE["session.ts: NYSE hours and holidays"]
    SO["adapters/jupiter.ts + solana-rpc.ts"]
  end
  CGAPI[("CoinGecko API: rwas, coins/markets, simple/price, market_chart, onchain pools")]
  JUP[("Jupiter quote API")]
  RPC[("Solana RPC")]
  JUPUI["jup.ag swap, user signs"]

  W -- every 60s --> AM
  S --> AA
  S -- won amount --> AQ
  P --> AW
  PH -- public address --> P
  AM --> CG & SE
  AA --> CG & SE
  AQ --> CG & SO
  AW --> SO & CG
  CG --> CGAPI
  SO -- USDC to token quote --> JUP
  SO -- balances, mint info --> RPC
  S -. Open in Jupiter .-> JUPUI
```

## Run it locally

```bash
git clone https://github.com/jonyKim/longtail-xstocks-krw
cd longtail-xstocks-krw
npm install
cp .env.example .env.local   # optional: add COINGECKO_API_KEY
npm run dev                  # http://localhost:3000
```

Node 20.9 or newer. **Recommended:** add the free hackathon Analyst key as `COINGECKO_API_KEY`, or a free CoinGecko Demo key as `COINGECKO_DEMO_API_KEY`, for full speed and the pools table.

A Demo key takes a minute to create and is the quickest way to see the app as it runs live.

It also runs **without any key** on the public CoinGecko API. The public rate limit makes the very first load slow (prices appear after roughly 30 to 60 seconds, and the "since US close" numbers fill in over the next few minutes), and the pools table is hidden. Later loads are served from cache.

Deploy: import the repo in Vercel, add `COINGECKO_API_KEY` (or `COINGECKO_DEMO_API_KEY`) as an environment variable, deploy. No database. If you host it on your own domain, set `NEXT_PUBLIC_SITE_URL` so link previews and MCP answers point to it.

## How it decides "best place to buy"

For a won amount, we convert to USDC at the live rate and ask Jupiter for a quote into every Solana token of that stock. For each token:

- **Your price per share** = USDC spent ÷ tokens received.
- **vs fair price** = your price ÷ CoinGecko's aggregated price across all issuers − 1.
- Gaps over 20% are treated as a different unit (for example a fractional token), not a premium.
- Tokens with under $10K of 24h volume are shown but never recommended: they are often permissioned (KYC-gated) or hard to sell.

The cheapest remaining token wins. Verdict: within 1% of fair = fair, up to 3% above = a bit pricey, more than that = expensive, and 1% or more below fair = cheaper than fair.

## Project layout

```
src/lib/config.ts            every constant: limits, thresholds, cache lifetimes, refresh intervals, URLs
src/lib/types.ts             API contract shared by routes, pages and MCP tools
src/lib/ports.ts             interfaces for market data, swap quotes and chain reads
src/lib/sources.ts           picks the provider behind each port
src/lib/adapters/            coingecko.ts, jupiter.ts, solana-rpc.ts (server only)
src/lib/services/            use cases: market, asset-detail, best-fill, wallet, catalog
src/lib/domain/              pure rules: best-fill ranking, since-close move
src/lib/session.ts           US session logic (regular / extended / daily break / closed, last regular close)
src/lib/verdict.ts           fair / a bit pricey / expensive / cheaper-than-fair and the one-sentence answer
src/lib/cache.ts             bounded in-memory TTL cache with stale-while-revalidate
src/lib/guard.ts             maps errors to JSON responses (400, 404, 502)
src/app/api/*                thin routes: market, asset detail, quote, wallet
src/app/api/mcp              read-only MCP server (3 tools) on the same services
src/app/page.tsx             watchlist
src/app/stock/[id]           best-fill comparison + session chart
src/app/wallet               read-only wallet view
tests/                       unit tests (Vitest)
e2e/                         end-to-end tests (Playwright)
```

## Use it from an AI assistant (MCP)

Bamjang is also a remote MCP server at **`https://longtail-xstocks-krw.vercel.app/api/mcp`** (Streamable HTTP). Add it to Claude (custom connector), ChatGPT, Cursor or any MCP client, then ask "Where should ₩1,000,000 of NVIDIA go tonight?".

| Tool | What it returns |
|---|---|
| `get_watchlist_krw` | 13 tokenized US stocks/ETFs in won, move since the US close, market status |
| `compare_best_fill(stock, krw_amount, lang)` | Live Jupiter quote per Solana token, shares, price per share in won, gap to CoinGecko fair price, verdict, best token and a Jupiter link |
| `get_wallet_overnight(address)` | A wallet's xStock positions valued in won, with the overnight change |

All tools are read-only (`readOnlyHint`). They never build or sign transactions: the assistant hands the person a Jupiter link and the person signs in their own wallet. That keeps Bamjang information-only and non-custodial, for people and for agents.

## Tests and demo recording

Unit tests cover the rules that produce the numbers (market sessions and holidays, since-close move, best-fill ranking, verdict sentences, cache):

```bash
npm test            # Vitest, no network needed
npm run typecheck
npm run lint
```

End-to-end tests (Playwright) walk the whole journey on desktop and phone: watchlist, language and currency toggles, best-fill compare and re-quote, Jupiter link, session chart and pools, wallet by address, a mocked Phantom connect that asserts nothing is ever signed, and API input validation.

```bash
npx playwright install chromium   # once
npm run test:e2e                  # against http://localhost:3000 (run npm run dev first)
npm run test:e2e:live             # against the live deployment
E2E_VIDEO=1 npm run test:e2e:live # also records every test to test-results/
npm run demo:record               # captioned walkthrough video (about 1.5 minutes) into demo/
```

## Built during the hackathon

Everything in this repository was built from 10 Dec 2026 for Long Tail.

## License

Source-available, all rights reserved. Judges and reviewers may clone and run it to evaluate the project; any other use, copying or redistribution needs written permission. See [LICENSE](LICENSE).

## Disclaimer

Information only. Not investment advice and not a broker: Bamjang never holds funds, never signs transactions, and sends users to Jupiter to swap themselves. Tokenized stocks may not be available to residents of every country; check your local rules.
