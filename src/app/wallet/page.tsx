"use client";
import Link from "next/link";
import { useState } from "react";
import { Footer, Header } from "@/components/shell";
import { usePrefs } from "@/components/providers";
import { useJson } from "@/components/use-json";
import { money, pct, tone } from "@/lib/format";
import { t, type Key } from "@/lib/i18n";
import { isSolAddress } from "@/lib/address";
import { ArrowRight } from "@/components/icons";

type Position = {
  ticker: string; assetId: string; name: string; nameKo: string; symbol: string; issuer: string;
  mint: string; amount: number; priceUsd: number; valueUsd: number; change24h: number | null;
  sinceClosePct: number | null; sinceCloseUsd: number | null;
};
type Wallet = { address: string; krwPerUsd: number; totalUsd: number; sinceCloseUsd: number | null; positions: Position[]; otherTokens: number };

// A real, public Solana wallet that holds several xStocks (from the CoinGecko Long Tail Builder Kit examples).
const EXAMPLE = "4gtnFprfzM2CRtRZeh8BuscNFTKvkvF4Cfzb1uneuAJs";

type PhantomProvider = { isPhantom?: boolean; connect: () => Promise<{ publicKey: { toString(): string } }> };

export default function WalletPage() {
  const { lang, ccy } = usePrefs();
  const [input, setInput] = useState("");
  const [address, setAddress] = useState<string | null>(null);
  const [connectErr, setConnectErr] = useState<Key | null>(null);
  const { data, error, loading } = useJson<Wallet>(address ? `/api/wallet/${address}` : null, 60000);

  async function connect() {
    setConnectErr(null);
    const w = window as unknown as { phantom?: { solana?: PhantomProvider }; solana?: PhantomProvider };
    const provider = w.phantom?.solana ?? w.solana;
    if (!provider?.isPhantom) {
      window.open("https://phantom.app/", "_blank");
      setConnectErr("noPhantom");
      return;
    }
    try {
      // Read-only: we only read the public key. Nothing is ever signed.
      const res = await provider.connect();
      const pk = res.publicKey.toString();
      setInput(pk);
      setAddress(pk);
    } catch {
      setConnectErr("connectFailed");
    }
  }

  return (
    <>
      <Header />
      <main className="mx-auto w-full max-w-6xl px-4 sm:px-6">
        <section className="py-8">
          <h1 className="text-3xl font-black">{t("wallet", lang)}</h1>
          <p className="mt-2 text-sm text-muted">{t("readOnly", lang)}</p>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button onClick={connect} className="rounded-xl bg-[#ab9ff2] px-4 py-2.5 font-bold text-black hover:brightness-110">
              {t("connect", lang)}
            </button>
            <span className="text-sm text-muted">{t("orPaste", lang)}</span>
            <form
              className="flex flex-1 gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                const a = input.trim();
                if (!a) return;
                if (!isSolAddress(a)) return setConnectErr("badAddress");
                setConnectErr(null);
                setAddress(a);
              }}
            >
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="e.g. 7xKX…"
                aria-label="Solana address"
                className="min-w-0 flex-1 rounded-xl border border-line bg-panel px-3 py-2.5 font-mono text-sm outline-none focus:border-accent"
              />
              <button className="rounded-xl border border-line px-4 py-2.5 text-sm hover:border-accent">{t("look", lang)}</button>
            </form>
          </div>
          <button
            onClick={() => {
              setInput(EXAMPLE);
              setAddress(EXAMPLE);
            }}
            className="mt-3 inline-flex items-center gap-1.5 text-sm text-accent hover:underline"
          >
            {t("tryExample", lang)}<ArrowRight />
          </button>
          {connectErr && <p className="mt-2 text-sm text-bad">{t(connectErr, lang)}</p>}
        </section>

        {address && !data && <p className="text-muted">{error ? t("error", lang) : loading ? t("loading", lang) : ""}</p>}
        {data && (
          <section className="rounded-2xl border border-line bg-panel p-5">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <div className="text-xs uppercase tracking-wider text-muted">{t("total", lang)}</div>
                <div className="text-4xl font-black tabular">{money(data.totalUsd, ccy, data.krwPerUsd)}</div>
                {data.sinceCloseUsd !== null && (
                  <div className="mt-2 text-lg tabular">
                    <span className="text-muted">{t("overnight", lang)} </span>
                    <span className={`font-semibold ${tone(data.sinceCloseUsd)}`}>
                      {data.sinceCloseUsd > 0 ? "+" : data.sinceCloseUsd < 0 ? "−" : ""}
                      {money(Math.abs(data.sinceCloseUsd), ccy, data.krwPerUsd)}
                    </span>
                  </div>
                )}
              </div>
              <div className="font-mono text-xs text-muted">{data.address.slice(0, 6)}…{data.address.slice(-6)}</div>
            </div>
            {data.positions.length === 0 ? (
              <p className="mt-6 text-sm text-muted">{t("noPositions", lang)}</p>
            ) : (
              <div className="mt-6 overflow-x-auto"><table className="w-full min-w-[600px] whitespace-nowrap text-sm tabular">
                <thead className="text-left text-xs text-muted">
                  <tr>
                    <th className="py-2">{t("colStock", lang)}</th><th>{t("colToken", lang)}</th><th className="text-right">{t("colAmount", lang)}</th>
                    <th className="text-right">{t("colValue", lang)}</th><th className="text-right">{t("sinceClose", lang)}</th><th className="text-right">{t("today", lang)}</th>
                  </tr>
                </thead>
                <tbody>
                  {data.positions.map((p) => (
                    <tr key={p.mint} className="border-t border-line">
                      <td className="py-2">
                        <Link href={`/stock/${p.assetId}`} className="font-semibold hover:text-accent">{p.ticker}</Link>{" "}
                        <span className="text-muted">{lang === "ko" ? p.nameKo : p.name}</span>
                      </td>
                      <td className="text-muted">{p.symbol} · {p.issuer}</td>
                      <td className="text-right">{p.amount.toLocaleString("en-US", { maximumFractionDigits: 4 })}</td>
                      <td className="text-right font-semibold">{money(p.valueUsd, ccy, data.krwPerUsd)}</td>
                      <td className={`text-right ${tone(p.sinceClosePct)}`}>{pct(p.sinceClosePct)}</td>
                      <td className={`text-right ${tone(p.change24h)}`}>{pct(p.change24h)}</td>
                    </tr>
                  ))}
                </tbody>
              </table></div>
            )}
          </section>
        )}
      </main>
      <Footer />
    </>
  );
}
