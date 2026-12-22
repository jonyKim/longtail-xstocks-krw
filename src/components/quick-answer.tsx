"use client";
import Link from "next/link";
import { useState } from "react";
import { ASSETS, assetById } from "@/lib/assets";
import { DEFAULT_ASSET_ID, jupiterSwapUrl, KRW_AMOUNT, REFRESH_MS } from "@/lib/config";
import { isRoutable } from "@/lib/domain/best-fill";
import type { QuoteResponse } from "@/lib/types";
import { t } from "@/lib/i18n";
import { PRESETS, presetLabel } from "@/lib/verdict";
import { usePrefs } from "./providers";
import { useJson } from "./use-json";
import { Answer } from "./answer";
import { ArrowRight, ArrowUpRight } from "./icons";

/** The whole product in one box: pick a stock and an amount, get the answer. */
export function QuickAnswer() {
  const { lang } = usePrefs();
  const [id, setId] = useState(DEFAULT_ASSET_ID);
  const [krw, setKrw] = useState<number>(KRW_AMOUNT.default);
  const { data: q, loading, error } = useJson<QuoteResponse>(`/api/quote?asset=${id}&krw=${krw}`, REFRESH_MS.quote);
  const asset = assetById(id) ?? ASSETS[0];
  // Only show an answer that matches what is selected now.
  const fresh = !!q && q.asset.id === id && q.krwAmount === krw;
  const best = fresh ? q.results.filter(isRoutable).find((r) => r.mint === q.best) : undefined;

  return (
    <section aria-labelledby="ask" className="rounded-3xl border border-accent/40 bg-panel p-5 shadow-[0_20px_60px_-30px_rgba(255,209,102,.35)] sm:p-7">
      <h2 id="ask" className="text-sm font-semibold text-accent">{t("askTitle", lang)}</h2>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <label htmlFor="ask-stock" className="sr-only">{t("askStock", lang)}</label>
        <select
          id="ask-stock"
          value={id}
          onChange={(e) => setId(e.target.value)}
          className="h-11 rounded-xl border border-line bg-bg px-3 text-base font-bold outline-none focus:border-accent"
        >
          {ASSETS.map((a) => (
            <option key={a.id} value={a.id}>
              {a.ticker} · {lang === "ko" ? a.nameKo : a.name}
            </option>
          ))}
        </select>
        <div role="group" aria-label={t("askAmount", lang)} className="flex flex-wrap gap-2">
          {PRESETS.map((p) => (
            <button
              key={p}
              onClick={() => setKrw(p)}
              aria-pressed={krw === p}
              className={`h-11 rounded-xl border px-3 text-sm font-semibold ${krw === p ? "border-accent bg-accent/10 text-accent" : "border-line text-muted hover:text-text"}`}
            >
              {presetLabel(p, lang)}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5 min-h-[88px]" aria-live="polite">
        {best && best.vsFairPct != null ? (
          <Answer
            lang={lang}
            krw={krw}
            ticker={asset.ticker}
            shares={best.shares}
            vsFairPct={best.vsFairPct}
            issuer={best.issuer}
            className={`text-xl sm:text-2xl ${loading ? "opacity-80" : ""}`}
          />
        ) : fresh ? (
          <p className="text-lg font-bold text-warn">{t("noRoute", lang)}</p>
        ) : error && !loading ? (
          <p className="text-muted">{t("error", lang)}</p>
        ) : (
          <p className="animate-pulse text-lg text-muted">{t("quoting", lang)}</p>
        )}
        {error && fresh && <p className="mt-1 text-xs text-warn">{t("quoteOld", lang)}</p>}
      </div>

      <div className="mt-4 flex flex-wrap gap-3">
        <Link href={`/stock/${id}`} className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-line px-4 text-sm font-semibold hover:border-accent">
          {t("details", lang)} <ArrowRight />
        </Link>
        {best && (
          <a
            href={jupiterSwapUrl(best.mint)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-bold text-black hover:brightness-110"
          >
            {t("openJup", lang)} <ArrowUpRight />
          </a>
        )}
      </div>
    </section>
  );
}
