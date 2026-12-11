// Records a walkthrough of about 1.5 minutes of the live app as a video, following docs/demo-script.md.
// Captions are drawn on screen so the footage reads without a voiceover; add narration in your editor.
//
//   npx playwright install chromium      (once, if you have no Playwright browser yet)
//   npm run demo:record                  (records the live site)
//   DEMO_URL=http://localhost:3000 npm run demo:record
//   DEMO_LANG=ko npm run demo:record     (Korean UI and captions)
//
// Output: demo/bamjang-demo-<time>.webm (1280x800). Phantom is mocked, read-only, with a public example wallet.
import { chromium } from "@playwright/test";
import { mkdirSync, renameSync } from "node:fs";

const BASE = process.env.DEMO_URL || "https://longtail-xstocks-krw.vercel.app";
const KO = process.env.DEMO_LANG === "ko";
const EXAMPLE = "4gtnFprfzM2CRtRZeh8BuscNFTKvkvF4Cfzb1uneuAJs"; // keep in sync with EXAMPLE_WALLET in src/lib/config.ts
const size = { width: 1280, height: 800 };
const C = KO
  ? {
      intro: "밤장: 정규장이 끝난 밤과 주말에도, 지금 가격이 적정한지 원화로 알려줘요.",
      ask: "종목과 금액만 고르면 한 문장으로 답해요: 몇 주를 사는지, 적정가 대비 비싼지, 어디서 사야 하는지.",
      cards: "모든 카드는 CoinGecko 실시간 시세를 원화로 바꾼 값이에요. '미장 마감 후'는 미국 종가 이후 움직임이에요.",
      stock: "엔비디아에 100만 원을 넣는다면? 솔라나의 엔비디아 토큰마다 Jupiter 실견적을 받아 비교해요.",
      big: "팔란티어에 5,000만 원이라면? 큰 주문은 가격을 움직여요. 판정은 실시간 유동성으로 다시 계산돼요.",
      chart: "음영은 정규장 밖의 시간이에요. 유동성이 얇은 야간과 주말, 한국 투자자가 깨어 있는 바로 그 시간이죠.",
      wallet: "내 지갑: Phantom을 읽기 전용으로 연결해요. 서명은 절대 요청하지 않아요.",
      outro: "준비되면 Jupiter에서 직접 스왑. 자산은 늘 내 지갑에. 밤장: 정규장이 끝나도, 원화로.",
    }
  : {
      intro: "Bamjang (밤장) is Korean for “night market”: is the price fair overnight and on weekends? Answered in won.",
      ask: "Pick a stock and an amount. One sentence answers: how many shares, is it a fair price, and where to buy.",
      cards: "Every card is live CoinGecko data converted to KRW. 'Since US close' is the move after the regular session ended.",
      stock: "₩1,000,000 into NVIDIA tonight? We get a live Jupiter quote for every Solana NVIDIA token and compare.",
      big: "₩50,000,000 of Palantir instead? A big order moves the price, and the verdict is recalculated from live liquidity.",
      chart: "Shaded hours are outside the regular session: thin overnight trading and weekends, exactly when Korean investors are awake.",
      wallet: "My wallet: connect Phantom read-only. Bamjang never asks you to sign anything.",
      outro: "Ready? Open the best route in Jupiter and stay in self-custody. Bamjang: US stocks after the bell, in won.",
    };

const pause = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: size, recordVideo: { dir: "demo", size }, locale: KO ? "ko-KR" : "en-US" });
await context.addInitScript(
  ({ pk, lang }) => {
    localStorage.setItem("lang", lang);
    localStorage.setItem("ccy", "KRW");
    const p = { isPhantom: true, connect: async () => ({ publicKey: { toString: () => pk } }) };
    Object.assign(window, { phantom: { solana: p }, solana: p });
  },
  { pk: EXAMPLE, lang: KO ? "ko" : "en" },
);
const page = await context.newPage();
page.setDefaultTimeout(60_000);

async function caption(text, ms = 6000) {
  await page.evaluate((t) => {
    let el = document.getElementById("demo-caption");
    if (!el) {
      el = document.createElement("div");
      el.id = "demo-caption";
      el.style.cssText =
        "position:fixed;left:50%;bottom:28px;transform:translateX(-50%);max-width:960px;padding:14px 22px;border-radius:14px;" +
        "background:rgba(11,16,32,.92);border:1px solid #ffd166;color:#e8ecf6;font:600 20px/1.45 system-ui,sans-serif;" +
        "text-align:center;z-index:99999;box-shadow:0 10px 40px rgba(0,0,0,.5);transition:opacity .3s";
      document.body.appendChild(el);
    }
    el.textContent = t;
  }, text);
  await pause(ms);
}
const scrollTo = (sel) => page.locator(sel).first().evaluate((e) => e.scrollIntoView({ behavior: "smooth", block: "center" }));

// 1. The answer box, then the watchlist
await page.goto(BASE);
const ask = page.getByRole("region").first();
await ask.getByRole("link", { name: /Jupiter/ }).waitFor();
await caption(C.intro, 7000);
await caption(C.ask, 5000);
await ask.getByRole("combobox").selectOption("tesla");
await pause(3500);
await ask.getByRole("button", { name: KO ? "1,000만원" : "₩10M" }).click();
await pause(4000);
const cards = page.getByTestId("watchlist").locator('a[href^="/stock/"]');
await cards.nth(12).waitFor();
await cards.first().evaluate((e) => e.scrollIntoView({ behavior: "smooth", block: "center" }));
await cards.first().hover();
await caption(C.cards, 7000);

// 2. Best place to buy
await cards.filter({ hasText: "NVDA" }).click();
await page.getByRole("link", { name: /Jupiter/ }).waitFor();
await caption(C.stock, 9000);
await scrollTo("table");
await pause(4000);
// A thinner market shows how the verdict reacts to order size.
await page.goto(`${BASE}/stock/palantir-technologies`);
await page.getByRole("link", { name: /Jupiter/ }).waitFor();
await page.getByRole("button", { name: KO ? "5,000만원" : "₩50M" }).click();
await pause(3500);
await caption(C.big, 7000);

// 3. Session chart
const chartTitle = page.getByText(/Last 7 days|최근 7일/).first();
await chartTitle.evaluate((e) => e.scrollIntoView({ behavior: "smooth", block: "start" }));
await pause(1200);
const chart = page.locator("main section").filter({ has: chartTitle }).locator("svg").last();
const box = await chart.boundingBox();
if (box) for (let x = 0.15; x <= 0.9; x += 0.15) { await page.mouse.move(box.x + box.width * x, box.y + box.height / 2, { steps: 12 }); await pause(500); }
await caption(C.chart, 6000);

// 4. Wallet
await page.goto(`${BASE}/wallet`);
await page.getByRole("button", { name: /Phantom/ }).click();
await page.locator("tbody tr").first().waitFor();
await caption(C.wallet, 8000);

// 5. Back to the trade link
await page.goto(`${BASE}/stock/nvidia`);
const jup = page.getByRole("link", { name: /Jupiter/ });
await jup.waitFor();
await jup.hover();
await caption(C.outro, 8000);

const video = page.video();
await context.close();
await browser.close();
mkdirSync("demo", { recursive: true });
const out = `demo/bamjang-demo-${KO ? "ko" : "en"}-${Date.now()}.webm`;
renameSync(await video.path(), out);
console.log("Saved", out);
