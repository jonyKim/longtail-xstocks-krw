"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { CURRENCIES, usePrefs } from "./providers";
import { LogoMark } from "./icons";
import { LANGS, t, type Lang } from "@/lib/i18n";
import { LINKS, REFRESH_MS } from "@/lib/config";
import type { Currency } from "@/lib/types";
import { duration, kst } from "@/lib/format";
import { closedReason, marketStatus } from "@/lib/session";

export function MarketBadge() {
  const { lang } = usePrefs();
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const first = setTimeout(() => setNow(Date.now()), 0);
    const i = setInterval(() => setNow(Date.now()), REFRESH_MS.marketBadge);
    return () => {
      clearTimeout(first);
      clearInterval(i);
    };
  }, []);
  if (now === null) return <div className="h-9" />;
  const s = marketStatus(now);
  const w = s.window;
  const isWeekend = closedReason(now) === "weekend";
  const label =
    w === "regular" ? t("winRegular", lang)
    : w === "extended" ? t("winExtended", lang)
    : w === "break" ? t("winBreak", lang)
    : isWeekend ? t("winWeekend", lang) : t("winHoliday", lang);
  // Regular session: count down to the close. Extended hours: to the regular open. Break or closed: to when trading resumes.
  const [verb, at] =
    w === "regular" ? [t("closesIn", lang), s.nextChangeAt]
    : w === "extended" ? [t("regularOpensIn", lang), s.nextChangeAt]
    : [t("resumesIn", lang), s.windowChangeAt];
  const dot = w === "regular" ? "bg-good" : w === "extended" ? "bg-warn" : "bg-muted";
  return (
    <div className="inline-flex flex-wrap items-center gap-x-2 rounded-2xl border border-line bg-panel px-3 py-1.5 text-sm">
      <span className={`h-2 w-2 rounded-full ${dot} animate-pulse`} />
      <span className="whitespace-nowrap font-medium">{label}</span>
      <span className="whitespace-nowrap text-muted">
        · {verb} {duration(at - now, lang)} · {kst(at, lang)} KST
      </span>
    </div>
  );
}

export function Header() {
  const { lang, setLang, ccy, setCcy } = usePrefs();
  return (
    <header className="mx-auto w-full max-w-6xl px-4 pt-6 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/" className="flex items-center gap-2">
          <LogoMark className="h-8 w-8" />
          <span className="text-2xl font-black tracking-tight">Bamjang</span>
          <span className="text-sm text-muted">밤장</span>
        </Link>
        <nav className="flex flex-wrap items-center gap-1.5 text-sm sm:gap-2">
          <Link href="/" className="whitespace-nowrap rounded-lg px-2 py-1.5 hover:bg-panel sm:px-3">{t("watchlist", lang)}</Link>
          <Link href="/wallet" className="whitespace-nowrap rounded-lg px-2 py-1.5 hover:bg-panel sm:px-3">{t("wallet", lang)}</Link>
          <Toggle<Currency> label={t("ccyLabel", lang)} value={ccy} options={CURRENCIES} onChange={setCcy} />
          <Toggle<Lang> label={t("langLabel", lang)} value={lang} options={LANGS} labels={LANG_LABELS} onChange={setLang} />
        </nav>
      </div>
      <div className="mt-4"><MarketBadge /></div>
    </header>
  );
}

const LANG_LABELS: Record<Lang, string> = { en: "EN", ko: "한" };

function Toggle<T extends string>({ label, value, options, labels, onChange }: { label: string; value: T; options: readonly T[]; labels?: Record<T, string>; onChange: (v: T) => void }) {
  return (
    <div role="group" aria-label={label} className="flex rounded-lg border border-line bg-panel p-0.5">
      {options.map((o) => (
        <button
          key={o}
          onClick={() => onChange(o)}
          aria-pressed={value === o}
          className={`rounded-md px-2.5 py-1 text-xs font-semibold ${value === o ? "bg-accent text-black" : "text-muted hover:text-text"}`}
        >
          {labels?.[o] ?? o}
        </button>
      ))}
    </div>
  );
}

export function Footer({ keyed }: { keyed?: boolean }) {
  const { lang } = usePrefs();
  return (
    <footer className="mx-auto mt-auto w-full max-w-6xl px-4 py-10 text-xs text-muted sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-6">
        <a href={LINKS.coingeckoApi} target="_blank" rel="noreferrer" className="flex items-center gap-2 hover:text-text">
          <span className="rounded bg-coingecko px-1.5 py-0.5 font-bold text-black">CG</span>
          Data by CoinGecko API
        </a>
        <span>{t("credits", lang)}</span>
      </div>
      {keyed === false && <p className="mt-3">{t("keyNote", lang)}</p>}
      <p className="mt-3 max-w-3xl">{t("disclaimer", lang)}</p>
    </footer>
  );
}
