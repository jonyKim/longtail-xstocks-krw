import type { Lang } from "./i18n";
import type { Currency } from "./types";

export function money(usd: number | null | undefined, ccy: Currency, krwPerUsd: number | null) {
  if (usd === null || usd === undefined || !Number.isFinite(usd)) return "—";
  if (ccy === "KRW" && krwPerUsd) {
    const v = usd * krwPerUsd;
    return "₩" + Math.round(v).toLocaleString("en-US");
  }
  return "$" + usd.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function compact(usd: number | null | undefined, ccy: Currency, krwPerUsd: number | null) {
  if (usd === null || usd === undefined || !Number.isFinite(usd)) return "—";
  const v = ccy === "KRW" && krwPerUsd ? usd * krwPerUsd : usd;
  const sym = ccy === "KRW" && krwPerUsd ? "₩" : "$";
  return sym + new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(v);
}

export function pct(v: number | null | undefined, digits = 2) {
  if (v === null || v === undefined || !Number.isFinite(v)) return "—";
  return (v > 0 ? "+" : "") + v.toFixed(digits) + "%";
}

/** Korean convention: red is up, blue is down. */
export const tone = (v: number | null | undefined) =>
  v === null || v === undefined ? "text-muted" : v > 0 ? "text-up" : v < 0 ? "text-down" : "text-muted";

export function duration(ms: number, lang: Lang) {
  const m = Math.max(0, Math.round(ms / 60000));
  const h = Math.floor(m / 60);
  const mm = m % 60;
  if (lang === "ko") return h ? `${h}시간 ${mm}분` : `${mm}분`;
  return h ? `${h}h ${mm}m` : `${mm}m`;
}

export const kst = (ms: number, lang: Lang = "en") =>
  new Intl.DateTimeFormat(lang === "ko" ? "ko-KR" : "en-GB", { timeZone: "Asia/Seoul", hour: "2-digit", minute: "2-digit", weekday: "short" }).format(ms);
