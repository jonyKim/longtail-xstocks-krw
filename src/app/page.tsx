"use client";
import Link from "next/link";
import { Footer, Header } from "@/components/shell";
import { usePrefs } from "@/components/providers";
import { useJson } from "@/components/use-json";
import { money, pct, tone } from "@/lib/format";
import { t } from "@/lib/i18n";
import { QuickAnswer } from "@/components/quick-answer";
import { InfoTip } from "@/components/icons";
import { AgentBox } from "@/components/agent-box";

import { ASSETS } from "@/lib/assets";
import { REFRESH_MS } from "@/lib/config";
import type { MarketResponse } from "@/lib/types";

const HOW_STEPS = [
  { n: 1, title: "how1t", body: "how1" },
  { n: 2, title: "how2t", body: "how2" },
  { n: 3, title: "how3t", body: "how3" },
] as const;
const SKELETON_CARDS = 6;

export default function Home() {
  const { lang, ccy } = usePrefs();
  const { data, error } = useJson<MarketResponse>("/api/market", REFRESH_MS.market, {
    // Since-close moves can arrive a little later on a cold start: ask again soon until they are all in.
    nextDelay: (d) => (d.partial ? REFRESH_MS.marketWhilePartial : REFRESH_MS.market),
  });
  return (
    <>
      <Header />
      <main className="mx-auto w-full max-w-6xl px-4 sm:px-6">
        <section className="py-8">
          <p className="mb-3 text-sm text-accent">{t("nameGloss", lang)}</p>
          <h1 className="text-3xl font-black tracking-tight sm:text-5xl">{t("tagline", lang)}</h1>
          <p className="mt-3 max-w-2xl text-muted">{t("sub", lang)}</p>
          {data?.krwPerUsd && (
            <p className="mt-3 text-xs text-muted tabular">USD/KRW {data.krwPerUsd.toFixed(1)}</p>
          )}
        </section>
        <div className="mb-8"><QuickAnswer /></div>
        <section className="mb-8 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {HOW_STEPS.map((s) => (
            <div key={s.n} className="rounded-2xl border border-line bg-panel/60 p-4">
              <div className="flex items-center gap-2 font-bold">
                <span className="grid h-6 w-6 place-items-center rounded-full bg-accent text-xs text-black">{s.n}</span>
                {t(s.title, lang)}
              </div>
              <p className="mt-2 text-sm text-muted">{t(s.body, lang, { n: ASSETS.length })}</p>
            </div>
          ))}
          <details className="rounded-2xl border border-line bg-panel/60 p-4 text-sm sm:col-span-3">
            <summary className="cursor-pointer font-semibold">{t("whatIs", lang)}</summary>
            <p className="mt-2 max-w-3xl text-muted">{t("whatIsBody", lang)}</p>
          </details>
        </section>
        {!data && (
          <>
            <p className="mb-3 text-sm text-muted">{error ? t("error", lang) : t("loadingSlow", lang)}</p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-hidden>
              {Array.from({ length: SKELETON_CARDS }, (_, i) => (
                <div key={i} className="h-[150px] animate-pulse rounded-2xl border border-line bg-panel" />
              ))}
            </div>
          </>
        )}
        {data && (
          <p className="mb-3 flex items-center gap-1 text-sm text-muted">
            {t("sinceClose", lang)} <InfoTip below label={t("whatDoesThisMean", lang)} text={t("sinceCloseHelp", lang)} />
          </p>
        )}
        <div data-testid="watchlist" className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {data?.assets.map((a) => (
            <Link
              key={a.id}
              href={`/stock/${a.id}`}
              className="group rounded-2xl border border-line bg-panel p-4 transition hover:border-accent/60 hover:bg-panel-2"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  {a.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={a.image} alt="" className="h-9 w-9 rounded-full bg-white/5" />
                  ) : (
                    <div className="h-9 w-9 rounded-full bg-white/10" />
                  )}
                  <div>
                    <div className="font-bold">{a.ticker}</div>
                    <div className="text-xs text-muted">{lang === "ko" ? a.nameKo : a.name}</div>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-lg font-bold tabular">{money(a.fairUsd, ccy, data.krwPerUsd)}</div>
                  <div className="text-xs tabular text-muted">{t("today", lang)} <span className={tone(a.change24h)}>{pct(a.change24h)}</span></div>
                </div>
              </div>
              <div className="mt-4 flex items-center justify-between rounded-xl bg-bg/60 px-3 py-2 text-sm">
                <span className="text-muted">{t("sinceClose", lang)}</span>
                <span className={`text-lg font-bold tabular ${tone(a.sinceClose?.changePct)}`}>{pct(a.sinceClose?.changePct)}</span>
              </div>
              <div className="mt-2 text-xs text-muted">
                {t("tokensOnSolana", lang, { n: a.solanaTokens })}
              </div>
            </Link>
          ))}
        </div>
        <AgentBox />
      </main>
      <Footer keyed={data?.keyed} />
    </>
  );
}
