import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const { mintInfo } = await import("@/lib/adapters/solana-rpc");

describe("mintInfo", () => {
  it("reads the dividend multiplier as the RPC returns it (strings)", () => {
    const info = {
      decimals: 8,
      extensions: [
        { extension: "metadataPointer", state: {} },
        { extension: "scaledUiAmountConfig", state: { authority: "A", multiplier: "1.0057321559499792", newMultiplier: "1.007474126658766", newMultiplierEffectiveTimestamp: 1793454300 } },
      ],
    };
    expect(mintInfo(info)).toEqual({ decimals: 8, uiScale: { multiplier: 1.0057321559499792, newMultiplier: 1.007474126658766, newMultiplierAt: 1793454300 } });
  });
  it("has no scale for plain mints", () => {
    expect(mintInfo({ decimals: 6 })).toEqual({ decimals: 6, uiScale: null });
  });
  it("drops a mint it cannot read instead of guessing", () => {
    expect(mintInfo(undefined)).toBeNull();
    expect(mintInfo({ decimals: 8, extensions: [{ extension: "scaledUiAmountConfig", state: { multiplier: "x" } }] })).toBeNull();
    expect(mintInfo({ decimals: 8, extensions: [{ extension: "scaledUiAmountConfig" }] })).toBeNull();
  });
});
