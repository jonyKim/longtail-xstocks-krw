"use client";
import Link from "next/link";
import { Footer, Header } from "@/components/shell";
import { usePrefs } from "@/components/providers";
import { useJson } from "@/components/use-json";
import { money, pct, tone } from "@/lib/format";
import { t } from "@/lib/i18n";

type Row = {
  id: string; ticker: string; name: string; nameKo: string; image: string | null;
  fairUsd: number | null; change24h: number | null; solanaTokens: number;
  sinceClose: { changePct: number; closePrice: number } | null;
};
type Market = { krwPerUsd: number | null; keyed: boolean; assets: Row[] };

export default function Home() {
  const { lang, ccy } = usePrefs();
  const { data, error } = useJson<Market>("/api/market", 60000);
  return (
    <>
      <Header />
      <main className="mx-auto w-full max-w-6xl px-4 sm:px-6">
        <section className="py-8">
          <h1 className="text-3xl font-black tracking-tight sm:text-5xl">{t("tagline", lang)}</h1>
          <p className="mt-3 max-w-2xl text-muted">{t("sub", lang)}</p>
          {data?.krwPerUsd && (
            <p className="mt-3 text-xs text-muted tabular">USD/KRW {data.krwPerUsd.toFixed(1)}</p>
          )}
        </section>
        {!data && <p className="text-muted">{error ? t("error", lang) : t("loading", lang)}</p>}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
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
                  <div className={`text-xs tabular ${tone(a.change24h)}`}>{t("today", lang)} {pct(a.change24h)}</div>
                </div>
              </div>
              <div className="mt-4 flex items-center justify-between rounded-xl bg-bg/60 px-3 py-2 text-sm">
                <span className="text-muted">{t("sinceClose", lang)}</span>
                <span className={`font-semibold tabular ${tone(a.sinceClose?.changePct)}`}>{pct(a.sinceClose?.changePct)}</span>
              </div>
              <div className="mt-2 text-xs text-muted">
                {a.solanaTokens} {lang === "ko" ? "" : " "}{t("tokensOnSolana", lang)}
              </div>
            </Link>
          ))}
        </div>
      </main>
      <Footer keyed={data?.keyed} />
    </>
  );
}
