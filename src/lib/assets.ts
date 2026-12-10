// The US stocks and ETFs Bamjang tracks. id = CoinGecko RWA id (/rwas/list).
export type Asset = { id: string; ticker: string; name: string; nameKo: string };

export const ASSETS: Asset[] = [
  { id: "nvidia", ticker: "NVDA", name: "NVIDIA", nameKo: "엔비디아" },
  { id: "tesla", ticker: "TSLA", name: "Tesla", nameKo: "테슬라" },
  { id: "apple", ticker: "AAPL", name: "Apple", nameKo: "애플" },
  { id: "alphabet-class-a", ticker: "GOOGL", name: "Alphabet", nameKo: "알파벳" },
  { id: "microsoft", ticker: "MSFT", name: "Microsoft", nameKo: "마이크로소프트" },
  { id: "amazon", ticker: "AMZN", name: "Amazon", nameKo: "아마존" },
  { id: "meta-platforms", ticker: "META", name: "Meta", nameKo: "메타" },
  { id: "palantir-technologies", ticker: "PLTR", name: "Palantir", nameKo: "팔란티어" },
  { id: "microstrategy", ticker: "MSTR", name: "Strategy", nameKo: "스트래티지" },
  { id: "coinbase", ticker: "COIN", name: "Coinbase", nameKo: "코인베이스" },
  { id: "circle-internet-group", ticker: "CRCL", name: "Circle", nameKo: "서클" },
  { id: "spdr-s-p-500-etf-trust", ticker: "SPY", name: "S&P 500 ETF", nameKo: "S&P 500 ETF" },
  { id: "invesco-qqq-etf", ticker: "QQQ", name: "Nasdaq 100 ETF", nameKo: "나스닥 100 ETF" },
];

const BY_ID = new Map(ASSETS.map((a) => [a.id, a]));
/** Looks an asset up by id. A Map, so "__proto__" or "constructor" never match. */
export const assetById = (id: string): Asset | undefined => BY_ID.get(id);

export const USDC_MINT = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
