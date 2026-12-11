# Bamjang · 3-minute demo script

Record at 1280×800, browser zoom 110%, KRW and EN selected. Speak English; Korean on screen is a feature, not a barrier.

| Time | Screen | Say |
|---|---|---|
| 0:00–0:05 | Logo and the line above the headline: "Bamjang (밤장) is Korean for night market". | "Bamjang means 'night market' in Korean. It tells you, in won, whether the price is fair overnight and on weekends." |
| 0:05–0:20 | Answer box and the market badge (e.g. "US extended hours · thin liquidity" or "Weekend · tokens still trade") | "Millions of Koreans invest in US stocks. Since December 7, Nasdaq trades 23 hours a day, but overnight spreads widen and weekends stay closed, while tokenized stocks on Solana trade 24/7. So the real question at night is: is this price fair right now, in won?" |
| 0:20–0:45 | Point at NVDA card: price in ₩, "Since US close", "4 tokens on Solana". Toggle 한/EN once. | "Every card is a real US stock. Prices are live from CoinGecko's RWA and markets endpoints, converted to won. 'Since US close' tells you how far the token drifted after the regular session ended, using hourly CoinGecko prices tagged by NYSE session." |
| 0:45–1:40 | Open NVDA. Leave ₩1M. Read the best-fill card, then the table. Then open PLTR (Palantir), press ₩50M and watch the verdict. | "Say I want to put one million won into Nvidia tonight. There are four different Nvidia tokens on Solana from four issuers. Bamjang asks Jupiter for a live quote into each one and shows what I'd actually receive and my real price per share, against CoinGecko's fair price across all issuers. Here [read the issuer, shares and gap from the screen]: a fair fill. Barely-traded tokens are shown but never recommended, because they're often KYC-gated. Now fifty million won of Palantir, a thinner market: a big order moves the price I'd really pay, and Bamjang recalculates the verdict from live liquidity. [Read the verdict on screen.]" |
| 1:40–2:05 | Scroll to the chart; hover a shaded weekend band. | "The chart shades every hour outside the regular session: thin overnight trading and weekends. You can see how much of the move happens then, exactly when Koreans are awake." |
| 2:05–2:35 | Wallet → "Try an example xStocks wallet" (or Connect Phantom). | "My wallet: connect Phantom read-only, or paste any address. This is a public example wallet. Solana RPC finds Token-2022 xStocks balances, CoinGecko prices them in won, and I see how much the portfolio moved since the regular close: here, [read the won figure from the screen]." |
| 2:35–2:50 | Claude (or any MCP client) with Bamjang added as a custom connector at `/api/mcp`. Ask: "오늘 밤 엔비디아 100만 원 어디서 사?" | "Bamjang is also an MCP server. My AI assistant gets the same live answer and a Jupiter link, but it can only read. I still sign every swap myself." |
| 2:50–3:00 | Back to the stock page, hover "Open in Jupiter". Show footer attribution. | "Bamjang never holds funds or signs anything. Bamjang: US stocks after the bell, in won." |

Checklist before recording: close `.env` files, hide bookmarks bar, warm the cache by opening every page once.

The numbers are live, so never read them from this script: say what the screen shows. Just before recording, check that ₩50M on Palantir gives a different verdict than ₩1M. If it does not that day, try Strategy (MSTR) or simply read the verdict as it is.
