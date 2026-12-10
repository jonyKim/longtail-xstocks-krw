import type { Lang } from "./i18n";

export type Verdict = "good" | "warn" | "bad";

/** How far the real fill is from the fair price across issuers. */
export function verdict(vsFairPct: number | null | undefined): Verdict | null {
  if (vsFairPct === null || vsFairPct === undefined) return null;
  const a = Math.abs(vsFairPct);
  return a < 1 ? "good" : a < 3 ? "warn" : "bad";
}

export const verdictClass = (v: Verdict | null) =>
  v === "good" ? "text-good" : v === "warn" ? "text-warn" : v === "bad" ? "text-bad" : "text-muted";

export function wonAmount(krw: number, lang: Lang) {
  if (lang === "ko") return krw % 10_000 === 0 ? `${(krw / 10_000).toLocaleString("en-US")}만 원` : `${krw.toLocaleString("en-US")}원`;
  return `₩${krw.toLocaleString("en-US")}`;
}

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
      verdict: v === "good" ? "적정한 가격이에요." : v === "warn" ? "조금 비싼 편이에요." : "지금은 비싸요.",
      where: `가장 유리한 곳: ${a.issuer}`,
      v,
    };
  }
  return {
    lead: `Right now, ${wonAmount(a.krw, lang)} buys `,
    shares: `${shares} shares of ${a.ticker}`,
    mid: `, ${gap} ${cheaper ? "below" : "above"} the fair price: `,
    verdict: v === "good" ? "a fair fill." : v === "warn" ? "a bit pricey." : "expensive right now.",
    where: `Best place: ${a.issuer}.`,
    v,
  };
}

export const PRESETS = [100_000, 1_000_000, 10_000_000, 50_000_000];
export const presetLabel = (p: number, lang: Lang) =>
  lang === "ko" ? `${(p / 10_000).toLocaleString("en-US")}만원` : `₩${new Intl.NumberFormat("en-US", { notation: "compact" }).format(p)}`;
