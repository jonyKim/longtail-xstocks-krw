"use client";
import Link from "next/link";
import { use, useEffect, useState } from "react";
import { Footer, Header } from "@/components/shell";
import { usePrefs } from "@/components/providers";
import { useJson } from "@/components/use-json";
import { SessionChart } from "@/components/chart";
import { compact, money, pct, tone } from "@/lib/format";
import { t } from "@/lib/i18n";
import { PRESETS, presetLabel, verdict, verdictClass as vClass } from "@/lib/verdict";
import { Answer } from "@/components/answer";
import { ArrowLeft, ArrowUpRight, InfoTip, Star } from "@/components/icons";

type SolToken = { coinId: string; symbol: string; issuer: string; mint: string; priceUsd: number | null; volumeUsd: number | null; image?: string };
type Detail = {
  krwPerUsd: number | null; keyed: boolean;
  asset: { id: string; ticker: string; name: string; nameKo: string; image: string | null };
  fairUsd: number | null; change24h: number | null; solanaTokens: SolToken[];
  chart: { points: { t: number; p: number; s: "open" | "weeknight" | "weekend" }[] };
  sinceClose: { changePct: number; closePrice: number; closeAt: number } | null;
  pools: { name: string; address: string; dex: string | null; liquidityUsd: number; volume24hUsd: number }[] | null;
};
type QuoteRow = SolToken & {
  routable: boolean; error?: string; shares?: number; effectivePriceUsd?: number;
  priceImpactPct?: number; vsFairPct?: number | null; comparable?: boolean; active?: boolean; route?: string[];
};
type Quote = { krwAmount: number; usdAmount: number; fairUsd: number | null; best: string | null; results: QuoteRow[] };


export default function StockPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { lang, ccy } = usePrefs();
  const { data } = useJson<Detail>(`/api/asset/${id}`, 60000);
  const [krw, setKrw] = useState(1_000_000);
  const [debounced, setDebounced] = useState(krw);
  useEffect(() => {
    const h = setTimeout(() => setDebounced(krw), 500);
    return () => clearTimeout(h);
  }, [krw]);
  const { data: q, loading: qLoading, error: qError } = useJson<Quote>(`/api/quote?asset=${id}&krw=${debounced}`, 30000);
  const rate = data?.krwPerUsd ?? null;
  const fmt = (usd: number) => money(usd, ccy, rate);
  const best = q?.results.find((r) => r.mint === q.best);
  const v = verdict(best?.vsFairPct);

  return (
    <>
      <Header />
      <main className="mx-auto w-full max-w-6xl px-4 sm:px-6">
        <Link href="/" className="mt-6 inline-flex items-center gap-1.5 text-sm text-muted hover:text-text"><ArrowLeft />{t("back", lang)}</Link>
        {!data ? (
          <div className="py-6" aria-busy>
            <p className="mb-4 text-sm text-muted">{t("loadingSlow", lang)}</p>
            <div className="h-12 w-48 animate-pulse rounded-xl bg-panel" />
            <div className="mt-6 h-56 animate-pulse rounded-2xl border border-line bg-panel" />
          </div>
        ) : (
          <>
            <section className="flex flex-wrap items-end justify-between gap-4 py-6">
              <div className="flex items-center gap-3">
                {data.asset.image && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={data.asset.image} alt="" className="h-12 w-12 rounded-full" />
                )}
                <div>
                  <h1 className="text-3xl font-black">{data.asset.ticker}</h1>
                  <div className="text-muted">{lang === "ko" ? data.asset.nameKo : data.asset.name}</div>
                </div>
              </div>
              <div className="w-full sm:w-auto sm:text-right">
                <div className="text-3xl font-black tabular">{money(data.fairUsd, ccy, rate)}</div>
                <div className="text-sm tabular">
                  <span className="text-muted">{t("sinceClose", lang)} </span>
                  <span className={tone(data.sinceClose?.changePct)}>{pct(data.sinceClose?.changePct)}</span>
                  <span className="text-muted"> · {t("today", lang)} </span>
                  <span className={tone(data.change24h)}>{pct(data.change24h)}</span>
                </div>
              </div>
            </section>

            {/* Spend box */}
            <section className="rounded-2xl border border-line bg-panel p-5">
              <div className="flex flex-wrap items-center gap-3">
                <label htmlFor="spend" className="text-sm text-muted">{t("spend", lang)}</label>
                <div className="flex items-center rounded-xl border border-line bg-bg px-3 py-2">
                  <span className="mr-1 text-muted">₩</span>
                  <input
                    id="spend"
                    inputMode="numeric"
                    value={krw.toLocaleString("en-US")}
                    onChange={(e) => setKrw(Number(e.target.value.replace(/[^0-9]/g, "")) || 0)}
                    className="w-40 bg-transparent text-lg font-bold outline-none tabular"
                  />
                </div>
                {PRESETS.map((p) => (
                  <button key={p} onClick={() => setKrw(p)} className={`rounded-lg border px-3 py-1.5 text-sm ${krw === p ? "border-accent text-accent" : "border-line text-muted hover:text-text"}`}>
                    {presetLabel(p, lang)}
                  </button>
                ))}
                {rate && <span className="ml-auto text-xs text-muted tabular">≈ ${(krw / rate).toLocaleString("en-US", { maximumFractionDigits: 0 })} USDC</span>}
              </div>

              <div className="mt-5">
                <div className="text-xs uppercase tracking-wider text-muted">{t("bestPlace", lang)}</div>
                {qError && !q ? (
                  <p className="mt-2 text-sm text-muted">{qError}</p>
                ) : !q || (qLoading && q.krwAmount !== debounced) ? (
                  <p className="mt-2 text-sm text-muted">{t("loading", lang)}</p>
                ) : best ? (
                  <div className="mt-2 grid gap-4 sm:grid-cols-[1fr_auto] sm:items-center">
                    <div>
                      <div className="text-2xl font-black">
                        {best.symbol} <span className="text-base font-medium text-muted">· {best.issuer}</span>
                      </div>
                      <div className="mt-1 text-sm tabular">
                        {t("youGet", lang)} <b>{best.shares?.toFixed(4)}</b> {t("shares", lang)} · {t("effPrice", lang)} <b>{fmt(best.effectivePriceUsd!)}</b> ·{" "}
                        <span className={v === "good" ? "text-good" : v === "warn" ? "text-warn" : "text-bad"}>
                          {pct(best.vsFairPct)} {t("vsFair", lang)}
                        </span>
                      </div>
                      {best.vsFairPct != null && (
                        <Answer lang={lang} krw={debounced} ticker={data.asset.ticker} shares={best.shares!} vsFairPct={best.vsFairPct} issuer={best.issuer} className="mt-3 text-base sm:text-lg" />
                      )}
                    </div>
                    <a
                      href={`https://jup.ag/swap/USDC-${best.mint}`}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-xl bg-accent px-5 py-3 text-center font-bold text-black hover:brightness-110"
                    >
                      <span className="inline-flex items-center gap-1.5">{t("openJup", lang)}<ArrowUpRight /></span>
                    </a>
                  </div>
                ) : (
                  <p className="mt-2 text-sm text-bad">{t("noRoute", lang)}</p>
                )}
              </div>

              {q && (
                <div className="mt-6 overflow-x-auto">
                  <div className="mb-2 text-xs uppercase tracking-wider text-muted">{t("allTokens", lang)}</div>
                  <table className="w-full min-w-[600px] whitespace-nowrap text-sm tabular">
                    <thead className="text-left text-xs text-muted">
                      <tr>
                        <th className="py-2">{t("colToken", lang)}</th>
                        <th>{t("issuer", lang)}</th>
                        <th className="text-right">{t("youGet", lang)}</th>
                        <th className="text-right">{t("effPrice", lang)}</th>
                        <th className="text-right"><span className="inline-flex items-center gap-1">{t("vsFair", lang)}<InfoTip below end text={t("fairHelp", lang)} /></span></th>
                        <th className="text-right">{t("volume", lang)}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {q.results.filter((r) => r.routable).map((r) => (
                        <tr key={r.mint} className={`border-t border-line ${r.mint === q.best ? "bg-accent/5" : ""}`}>
                          <td className="py-2 font-semibold"><span className="inline-flex items-center gap-1.5">{r.mint === q.best && <Star className="h-3.5 w-3.5 text-accent" />}{r.symbol}</span></td>
                          <td className="text-muted">{r.issuer}</td>
                          {r.routable ? (
                            <>
                              <td className="text-right">{r.shares?.toFixed(4)}</td>
                              <td className="text-right">{fmt(r.effectivePriceUsd!)}</td>
                              <td className={`text-right ${r.comparable ? vClass(verdict(r.vsFairPct)) : "text-muted"}`}>
                                {r.comparable ? pct(r.vsFairPct) : t("unitDiffers", lang)}
                                {r.comparable && !r.active && <div className="text-[10px] text-warn">{t("lowActivity", lang)}</div>}
                              </td>
                            </>
                          ) : (
                            <td colSpan={3} className="text-right text-muted">{t("noRouteRow", lang)}</td>
                          )}
                          <td className="text-right text-muted">{compact(r.volumeUsd, ccy, rate)}</td>
                        </tr>
                      ))}
                      {q.results.some((r) => !r.routable) && (
                        <tr className="border-t border-line">
                          <td colSpan={6} className="py-2 text-muted">
                            <details>
                              <summary className="cursor-pointer">
                                {t("othersSummary", lang).replace("{n}", String(q.results.filter((r) => !r.routable).length))}
                              </summary>
                              <ul className="mt-2 space-y-1 whitespace-normal">
                                {q.results.filter((r) => !r.routable).map((r) => (
                                  <li key={r.mint}>
                                    <b className="text-text">{r.symbol}</b> · {r.issuer} · {t("volume", lang)} {compact(r.volumeUsd, ccy, rate)}
                                  </li>
                                ))}
                              </ul>
                              <p className="mt-1 text-xs whitespace-normal">{t("noRouteRow", lang)}</p>
                            </details>
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                  <p className="mt-2 text-xs text-muted">
                    {t("fairPrice", lang)}: {money(q.fairUsd, ccy, rate)} · {t("quoteNote", lang)}
                  </p>
                </div>
              )}
            </section>

            <section className="mt-6 rounded-2xl border border-line bg-panel p-5">
              <div className="mb-2 text-xs uppercase tracking-wider text-muted">{t("chartTitle", lang)}</div>
              <SessionChart points={data.chart.points} fmt={fmt} />
            </section>

            {data.pools && data.pools.length > 0 && (
              <section className="mt-6 overflow-x-auto rounded-2xl border border-line bg-panel p-5">
                <div className="mb-2 text-xs uppercase tracking-wider text-muted">
                  {t("pools", lang)} · {data.solanaTokens[0]?.symbol}
                </div>
                <table className="w-full min-w-[600px] whitespace-nowrap text-sm tabular">
                  <thead className="text-left text-xs text-muted">
                    <tr><th className="py-2">{t("pool", lang)}</th><th>DEX</th><th className="text-right">{t("liquidity", lang)}</th><th className="text-right">{t("volume", lang)}</th></tr>
                  </thead>
                  <tbody>
                    {data.pools.map((p) => (
                      <tr key={p.address} className="border-t border-line">
                        <td className="py-2">{p.name}</td>
                        <td className="text-muted">{p.dex}</td>
                        <td className="text-right">{compact(p.liquidityUsd, ccy, rate)}</td>
                        <td className="text-right">{compact(p.volume24hUsd, ccy, rate)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            )}
          </>
        )}
      </main>
      <Footer keyed={data?.keyed} />
    </>
  );
}
