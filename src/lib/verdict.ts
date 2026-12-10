import type { Lang } from "./i18n";

export type Verdict = "good" | "warn" | "bad" | "cheap";

/** Within this gap (in %) of the fair price a fill counts as fair; up to PRICEY_BAND_PCT it is "a bit pricey". */
export const FAIR_BAND_PCT = 1;
export const PRICEY_BAND_PCT = 3;

/** How far the real fill is from the fair price across issuers. */
export function verdict(vsFairPct: number | null | undefined): Verdict | null {
  if (vsFairPct === null || vsFairPct === undefined) return null;
  // Paying well under the fair price is not "expensive": it gets its own verdict.
  if (vsFairPct <= -FAIR_BAND_PCT) return "cheap";
  return vsFairPct < FAIR_BAND_PCT ? "good" : vsFairPct < PRICEY_BAND_PCT ? "warn" : "bad";
}

export const verdictClass = (v: Verdict | null) =>
  v === "good" || v === "cheap" ? "text-good" : v === "warn" ? "text-warn" : v === "bad" ? "text-bad" : "text-muted";

export function wonAmount(krw: number, lang: Lang) {
  if (lang === "ko") return krw % 10_000 === 0 ? `${(krw / 10_000).toLocaleString("en-US")}만 원` : `${krw.toLocaleString("en-US")}원`;
  return `₩${krw.toLocaleString("en-US")}`;
}

const VERDICT_TEXT: Record<Verdict, Record<Lang, string>> = {
  good: { en: "a fair fill.", ko: "적정한 가격이에요." },
  warn: { en: "a bit pricey.", ko: "조금 비싼 편이에요." },
  bad: { en: "expensive right now.", ko: "지금은 비싸요." },
  cheap: { en: "cheaper than fair right now.", ko: "지금은 적정가보다 싸요." },
};

/** The one-sentence answer, split into parts so the UI can emphasise numbers. */
export function answerParts(
  lang: Lang,
  a: { krw: number; ticker: string; shares: number; vsFairPct: number; issuer: string },
) {
  const v = verdict(a.vsFairPct)!;
  const gap = Math.abs(a.vsFairPct).toFixed(2) + "%";
  const cheaper = a.vsFairPct < 0;
  const signed = (a.vsFairPct > 0 ? "+" : "") + a.vsFairPct.toFixed(2) + "%";
  const shares = a.shares >= 100 ? a.shares.toFixed(1) : a.shares.toFixed(2);
  if (lang === "ko") {
    return {
      lead: `지금 ${wonAmount(a.krw, lang)}이면 ${a.ticker} `,
      shares: `${shares}주`,
      mid: `를 살 수 있어요. 적정가 대비 ${signed}로 `,
      verdict: VERDICT_TEXT[v].ko,
      where: `가장 유리한 곳: ${a.issuer}`,
      v,
    };
  }
  return {
    lead: `Right now, ${wonAmount(a.krw, lang)} buys `,
    shares: `${shares} shares of ${a.ticker}`,
    mid: `, ${gap} ${cheaper ? "below" : "above"} the fair price: `,
    verdict: VERDICT_TEXT[v].en,
    where: `Best place: ${a.issuer}.`,
    v,
  };
}

export const PRESETS = [100_000, 1_000_000, 10_000_000, 50_000_000];
export const presetLabel = (p: number, lang: Lang) =>
  lang === "ko" ? `${(p / 10_000).toLocaleString("en-US")}만원` : `₩${new Intl.NumberFormat("en-US", { notation: "compact" }).format(p)}`;
