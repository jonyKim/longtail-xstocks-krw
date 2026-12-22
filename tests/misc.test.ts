import { beforeEach, describe, expect, it, vi } from "vitest";
import { isSolAddress } from "@/lib/address";
import { ASSETS, assetById } from "@/lib/assets";
import { mapLimit } from "@/lib/async";
import { cached, clearCache } from "@/lib/cache";
import { EXAMPLE_WALLET, USDC_MINT } from "@/lib/config";
import { t } from "@/lib/i18n";

describe("assetById", () => {
  it("finds known stocks", () => {
    expect(assetById("nvidia")?.ticker).toBe("NVDA");
  });
  it("rejects unknown ids and object prototype keys", () => {
    for (const id of ["nope", "", "__proto__", "constructor", "toString"]) expect(assetById(id)).toBeUndefined();
  });
  it("has unique ids and tickers", () => {
    expect(new Set(ASSETS.map((a) => a.id)).size).toBe(ASSETS.length);
    expect(new Set(ASSETS.map((a) => a.ticker)).size).toBe(ASSETS.length);
  });
});

describe("isSolAddress", () => {
  it("accepts real addresses", () => {
    expect(isSolAddress(EXAMPLE_WALLET)).toBe(true);
    expect(isSolAddress(USDC_MINT)).toBe(true);
  });
  it("rejects anything else", () => {
    for (const s of ["", "bad", "0x52908400098527886E0F7030069857D2E4169EE7", `${EXAMPLE_WALLET}/..`, "O0Il".repeat(10)]) expect(isSolAddress(s)).toBe(false);
  });
});

describe("t", () => {
  it("fills placeholders in both languages", () => {
    expect(t("tokensOnSolana", "en", { n: 4 })).toBe("4 tokens on Solana");
    expect(t("tokensOnSolana", "ko", { n: 4 })).toBe("솔라나 토큰 4개");
  });
});

describe("mapLimit", () => {
  it("keeps order and respects the limit", async () => {
    let running = 0, peak = 0;
    const out = await mapLimit([3, 1, 2, 5, 4], 2, async (n) => {
      peak = Math.max(peak, ++running);
      await new Promise((r) => setTimeout(r, n));
      running--;
      return n * 10;
    });
    expect(out).toEqual([30, 10, 20, 50, 40]);
    expect(peak).toBe(2);
  });
});

describe("cached", () => {
  beforeEach(() => {
    clearCache();
    vi.useRealTimers();
  });
  it("loads once inside the TTL and shares in-flight loads", async () => {
    const load = vi.fn(async () => "v");
    const [a, b] = await Promise.all([cached("k", 1000, load), cached("k", 1000, load)]);
    expect([a, b, await cached("k", 1000, load)]).toEqual(["v", "v", "v"]);
    expect(load).toHaveBeenCalledTimes(1);
  });
  it("serves a stale value at once and refreshes in the background", async () => {
    vi.useFakeTimers();
    let n = 0;
    const load = vi.fn(async () => ++n);
    expect(await cached("k", 1000, load, 10)).toBe(1);
    vi.advanceTimersByTime(2000);
    expect(await cached("k", 1000, load, 10)).toBe(1);
    await vi.runAllTimersAsync();
    expect(await cached("k", 1000, load, 10)).toBe(2);
  });
  it("reloads once the stale window has passed", async () => {
    vi.useFakeTimers();
    let n = 0;
    const load = async () => ++n;
    await cached("k", 1000, load, 2);
    vi.advanceTimersByTime(2500);
    expect(await cached("k", 1000, load, 2)).toBe(2);
  });
  it("does not cache failures, and falls back to the last value only inside the stale window", async () => {
    vi.useFakeTimers();
    const down = async () => Promise.reject(new Error("down"));
    await expect(cached("k", 1000, down)).rejects.toThrow("down");
    expect(await cached("k", 1000, async () => "ok", 2)).toBe("ok");
    vi.advanceTimersByTime(1500);
    expect(await cached("k", 1000, down, 2)).toBe("ok");
    await vi.runAllTimersAsync();
    vi.advanceTimersByTime(5000);
    await expect(cached("k", 1000, down, 2)).rejects.toThrow("down");
  });
});
