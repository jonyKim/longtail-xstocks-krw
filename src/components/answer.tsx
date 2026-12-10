"use client";
import type { Lang } from "@/lib/i18n";
import { answerParts, verdictClass } from "@/lib/verdict";

/** "Right now, ₩1,000,000 buys 5.63 shares of NVDA, 0.16% above the fair price: a fair fill. Best place: Backpack." */
export function Answer({
  lang, krw, ticker, shares, vsFairPct, issuer, className = "",
}: { lang: Lang; krw: number; ticker: string; shares: number; vsFairPct: number; issuer: string; className?: string }) {
  const a = answerParts(lang, { krw, ticker, shares, vsFairPct, issuer });
  return (
    <p className={`text-balance font-bold leading-snug ${className}`}>
      {a.lead}
      <span className="text-accent">{a.shares}</span>
      {a.mid}
      <span className={verdictClass(a.v)}>{a.verdict}</span> <span className="text-muted">{a.where}</span>
    </p>
  );
}
