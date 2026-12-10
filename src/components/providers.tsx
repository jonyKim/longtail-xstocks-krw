"use client";
import { createContext, useContext, useEffect, useState } from "react";
import { STORAGE_KEYS } from "@/lib/config";
import { LANGS, type Lang } from "@/lib/i18n";
import type { Currency } from "@/lib/types";

export const CURRENCIES: readonly Currency[] = ["KRW", "USD"];
const isLang = (v: unknown): v is Lang => LANGS.includes(v as Lang);
const isCurrency = (v: unknown): v is Currency => CURRENCIES.includes(v as Currency);

type Prefs = { lang: Lang; setLang: (l: Lang) => void; ccy: Currency; setCcy: (c: Currency) => void };
const Ctx = createContext<Prefs>({ lang: "en", setLang: () => {}, ccy: "KRW", setCcy: () => {} });

export function Providers({ children }: { children: React.ReactNode }) {
  const [lang, setLang] = useState<Lang>("en");
  const [ccy, setCcy] = useState<Currency>("KRW");
  useEffect(() => {
    // Restore saved preferences after hydration (deferred so the first render matches the server).
    const h = setTimeout(() => {
      const l = localStorage.getItem(STORAGE_KEYS.lang);
      const c = localStorage.getItem(STORAGE_KEYS.ccy);
      if (isLang(l)) setLang(l);
      else if (navigator.language.startsWith("ko")) setLang("ko");
      if (isCurrency(c)) setCcy(c);
    }, 0);
    return () => clearTimeout(h);
  }, []);
  // Keep <html lang> in step with the chosen language (screen readers, browser translation).
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  // Save only when the person changes a setting. (Saving in an effect on mount overwrote
  // the stored choice with the default before it could be restored.)
  const chooseLang = (l: Lang) => {
    setLang(l);
    localStorage.setItem(STORAGE_KEYS.lang, l);
  };
  const chooseCcy = (c: Currency) => {
    setCcy(c);
    localStorage.setItem(STORAGE_KEYS.ccy, c);
  };
  return <Ctx.Provider value={{ lang, setLang: chooseLang, ccy, setCcy: chooseCcy }}>{children}</Ctx.Provider>;
}

export const usePrefs = () => useContext(Ctx);
