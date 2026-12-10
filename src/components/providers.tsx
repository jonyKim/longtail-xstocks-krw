"use client";
import { createContext, useContext, useEffect, useState } from "react";
import type { Lang } from "@/lib/i18n";

type Prefs = { lang: Lang; setLang: (l: Lang) => void; ccy: "KRW" | "USD"; setCcy: (c: "KRW" | "USD") => void };
const Ctx = createContext<Prefs>({ lang: "en", setLang: () => {}, ccy: "KRW", setCcy: () => {} });

export function Providers({ children }: { children: React.ReactNode }) {
  const [lang, setLang] = useState<Lang>("en");
  const [ccy, setCcy] = useState<"KRW" | "USD">("KRW");
  useEffect(() => {
    // Restore saved preferences after hydration (deferred so the first render matches the server).
    const h = setTimeout(() => {
      const l = localStorage.getItem("lang");
      const c = localStorage.getItem("ccy");
      if (l === "en" || l === "ko") setLang(l);
      else if (navigator.language.startsWith("ko")) setLang("ko");
      if (c === "KRW" || c === "USD") setCcy(c);
    }, 0);
    return () => clearTimeout(h);
  }, []);
  // Save only when the person changes a setting. (Saving in an effect on mount overwrote
  // the stored choice with the default before it could be restored.)
  const chooseLang = (l: Lang) => {
    setLang(l);
    localStorage.setItem("lang", l);
  };
  const chooseCcy = (c: "KRW" | "USD") => {
    setCcy(c);
    localStorage.setItem("ccy", c);
  };
  return <Ctx.Provider value={{ lang, setLang: chooseLang, ccy, setCcy: chooseCcy }}>{children}</Ctx.Provider>;
}

export const usePrefs = () => useContext(Ctx);
