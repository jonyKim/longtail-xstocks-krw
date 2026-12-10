import { defineConfig, devices } from "@playwright/test";

// Runs the full user journey against a deployed site or a local server.
//   E2E_BASE_URL=https://longtail-xstocks-krw.vercel.app npx playwright test
//   E2E_VIDEO=1 ... also records a video of every test into test-results/
const baseURL = process.env.E2E_BASE_URL || "http://localhost:3000";
const video = process.env.E2E_VIDEO ? "on" : "off";

export default defineConfig({
  testDir: "e2e",
  timeout: 90_000,
  expect: { timeout: 45_000 }, // first keyless load can take ~30s
  retries: 0,
  workers: 1, // be gentle with CoinGecko and Jupiter rate limits
  reporter: [["list"], ["html", { open: "never" }]],
  use: { baseURL, video, trace: "off", locale: "en-US" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
});
