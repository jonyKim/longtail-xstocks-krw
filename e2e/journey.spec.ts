import { expect, test, type Page } from "@playwright/test";
import { EXAMPLE_WALLET as EXAMPLE } from "../src/lib/config";

const cards = (page: Page) => page.getByTestId("watchlist").locator('a[href^="/stock/"]');

async function noSideScroll(page: Page) {
  const [sw, w] = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
  expect(sw, "page should not scroll sideways").toBeLessThanOrEqual(w + 1);
}

test.describe("Watchlist", () => {
  test("shows 13 stocks in won with since-close and attribution", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/after the bell/);
    await expect(page.getByText(/US regular session open|US extended hours|US daily break|Weekend|US holiday/)).toBeVisible();
    await expect(cards(page)).toHaveCount(13);
    await expect(cards(page).first()).toContainText("₩");
    await expect(cards(page).first()).toContainText("Since US close");
    await expect(page.getByText("Data by CoinGecko API")).toBeVisible();
    await noSideScroll(page);
  });

  test("brand icons are ours, not the framework defaults", async ({ page, request }) => {
    await page.goto("/");
    const icon = await page.locator('link[rel="icon"]').first().getAttribute("href");
    expect(icon).toBeTruthy();
    expect((await request.get(icon!)).ok()).toBeTruthy();
    expect((await request.get("/apple-icon.png")).ok()).toBeTruthy();
    const og = await page.locator('meta[property="og:image"]').getAttribute("content");
    expect(og).toContain("opengraph-image");
  });

  test("language and currency toggles work and are remembered", async ({ page }) => {
    await page.goto("/");
    await expect(cards(page)).toHaveCount(13);
    await page.getByRole("button", { name: "한" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/원화/);
    await page.getByRole("button", { name: "USD" }).click();
    await expect(cards(page).first()).toContainText("$");
    await page.reload();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/원화/);
    await expect(cards(page).first()).toContainText("$");
  });
});

test.describe("Ask Bamjang (home answer)", () => {
  test("answers in one sentence and follows the selected stock", async ({ page }) => {
    await page.goto("/");
    const box = page.getByRole("region", { name: /Ask Bamjang/ });
    await expect(box.getByText(/Right now, ₩1,000,000 buys [\d.]+ shares of NVDA/)).toBeVisible();
    await expect(box.getByRole("link", { name: /Open in Jupiter/ })).toHaveAttribute("href", /jup\.ag\/swap\/USDC-/);
    await box.getByLabel("Stock").selectOption("tesla");
    await expect(box.getByText(/shares of TSLA/)).toBeVisible();
    await box.getByRole("button", { name: "₩10M" }).click();
    await expect(box.getByText(/₩10,000,000 buys [\d.]+ shares of TSLA/)).toBeVisible();
    await box.getByRole("link", { name: /Compare every token/ }).click();
    await expect(page).toHaveURL(/\/stock\/tesla/);
  });
});

test.describe("Stock detail", () => {
  test("compares every Solana token and links the best one to Jupiter", async ({ page }) => {
    await page.goto("/");
    await cards(page).filter({ hasText: "NVDA" }).click();
    await expect(page).toHaveURL(/\/stock\/nvidia/);
    await expect(page.getByText("Best place to buy right now")).toBeVisible();
    const youGet = page.getByText(/You get [\d.]+ shares/);
    await expect(youGet).toBeVisible();
    const shares = Number((await youGet.innerText()).match(/You get ([\d.]+)/)![1]);
    expect(shares).toBeGreaterThan(0);

    const jup = page.getByRole("link", { name: /Open in Jupiter/ });
    await expect(jup).toHaveAttribute("href", /^https:\/\/jup\.ag\/swap\/USDC-[1-9A-HJ-NP-Za-km-z]{32,44}$/);

    const rows = page.locator("table").first().locator("tbody tr");
    expect(await rows.count()).toBeGreaterThanOrEqual(2);
    await expect(page.getByText(/a fair fill\.|a bit pricey\.|expensive right now\.|cheaper than fair right now\./).first()).toBeVisible();
    await noSideScroll(page);
  });

  test("a bigger amount re-quotes", async ({ page }) => {
    await page.goto("/stock/nvidia");
    const youGet = page.getByText(/You get [\d.]+ shares/);
    await expect(youGet).toBeVisible();
    const small = Number((await youGet.innerText()).match(/You get ([\d.]+)/)![1]);
    await page.getByRole("button", { name: "₩50M" }).click();
    await expect(page.getByLabel("If I spend")).toHaveValue("50,000,000");
    await expect
      .poll(async () => Number(((await youGet.innerText()).match(/You get ([\d.]+)/) ?? [])[1] ?? 0), { timeout: 45_000 })
      .toBeGreaterThan(small * 10);
  });

  test("shows the session chart and onchain pools when keyed", async ({ page, request }) => {
    const market = await (await request.get("/api/market")).json();
    await page.goto("/stock/nvidia");
    await expect(page.getByText(/Last 7 days/i)).toBeVisible();
    if (market.keyed) await expect(page.getByText(/raydium|meteora|orca/i).first()).toBeVisible();
  });
});

test.describe("My wallet", () => {
  test("example wallet shows xStock positions valued in won", async ({ page }) => {
    await page.goto("/wallet");
    await page.getByRole("button", { name: /Try an example/ }).click();
    await expect(page.getByText(/total value/i)).toBeVisible();
    await expect(page.locator("tbody tr").first()).toContainText("₩");
    await noSideScroll(page);
  });

  test("pasted address works and a bad one is rejected", async ({ page }) => {
    await page.goto("/wallet");
    await page.getByLabel("Solana address").fill("not-an-address");
    await page.getByRole("button", { name: /Look up/ }).click();
    await expect(page.getByText(/Not a Solana address|Couldn't/i)).toBeVisible();
    await page.getByLabel("Solana address").fill(EXAMPLE);
    await page.getByRole("button", { name: /Look up/ }).click();
    await expect(page.getByText(/total value/i)).toBeVisible();
  });

  test("Phantom connect is read-only (mocked wallet, nothing is ever signed)", async ({ page }) => {
    await page.addInitScript((pk) => {
      const calls: string[] = [];
      const deny = (name: string) => async () => {
        calls.push(name);
        throw new Error(`${name} must never be called`);
      };
      const provider = {
        isPhantom: true,
        connect: async () => {
          calls.push("connect");
          return { publicKey: { toString: () => pk } };
        },
        signTransaction: deny("signTransaction"),
        signAllTransactions: deny("signAllTransactions"),
        signAndSendTransaction: deny("signAndSendTransaction"),
        signMessage: deny("signMessage"),
      };
      Object.assign(window, { phantom: { solana: provider }, solana: provider, __walletCalls: calls });
    }, EXAMPLE);
    await page.goto("/wallet");
    await page.getByRole("button", { name: "Connect Phantom" }).click();
    await expect(page.getByLabel("Solana address")).toHaveValue(EXAMPLE);
    await expect(page.getByText(/total value/i)).toBeVisible();
    const calls = await page.evaluate(() => (window as unknown as { __walletCalls: string[] }).__walletCalls);
    expect(calls).toEqual(["connect"]);
  });
});

test.describe("MCP server (AI assistants)", () => {
  const headers = { "content-type": "application/json", accept: "application/json, text/event-stream", "mcp-protocol-version": "2025-06-18" };
  const rpc = async (request: import("@playwright/test").APIRequestContext, method: string, params: object = {}) => {
    const res = await request.post("/api/mcp", { headers, data: { jsonrpc: "2.0", id: 1, method, params } });
    expect(res.ok()).toBeTruthy();
    const body = await res.text();
    const line = body.split("\n").find((l) => l.startsWith("data: ")) ?? body;
    return JSON.parse(line.replace(/^data: /, ""));
  };

  test("lists three read-only tools", async ({ request }) => {
    const r = await rpc(request, "tools/list");
    const tools = r.result.tools as { name: string; annotations?: { readOnlyHint?: boolean } }[];
    expect(tools.map((t) => t.name).sort()).toEqual(["compare_best_fill", "get_wallet_overnight", "get_watchlist_krw"]);
    for (const t of tools) expect(t.annotations?.readOnlyHint).toBe(true);
  });

  test("compare_best_fill answers in Korean with a Jupiter link", async ({ request }) => {
    const r = await rpc(request, "tools/call", { name: "compare_best_fill", arguments: { stock: "엔비디아", krw_amount: 1_000_000, lang: "ko" } });
    const summary = r.result.content[0].text as string;
    const data = JSON.parse(r.result.content[1].text);
    expect(data.tokens.length).toBeGreaterThanOrEqual(2);
    if (data.jupiterUrl) {
      expect(summary).toMatch(/NVDA [\d.]+주를 살 수 있어요/);
      expect(data.jupiterUrl).toMatch(/^https:\/\/jup\.ag\/swap\/USDC-/);
    }
  });

  test("get_wallet_overnight values the example wallet in won", async ({ request }) => {
    const r = await rpc(request, "tools/call", { name: "get_wallet_overnight", arguments: { address: EXAMPLE } });
    const data = JSON.parse(r.result.content[1].text);
    expect(data.positions.length).toBeGreaterThan(0);
    expect(data.totalKrw).toBeGreaterThan(0);
  });
});

test.describe("API", () => {
  test("quote endpoint validates input", async ({ request }) => {
    expect((await request.get("/api/quote?asset=nvidia&krw=10")).status()).toBe(400);
    expect((await request.get("/api/quote?asset=nope&krw=1000000")).status()).toBe(404);
    expect((await request.get("/api/wallet/bad")).status()).toBe(400);
  });
});
