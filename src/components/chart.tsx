"use client";
import { useState } from "react";
import { CHART_DAYS } from "@/lib/config";
import { t, type Key, type Lang } from "@/lib/i18n";
import type { SessionKind } from "@/lib/session";
import type { ChartPoint } from "@/lib/types";

const W = 800, H = 220, PAD = 8;
const SESSION_LABEL: Record<SessionKind, Key> = { open: "chartOpen", weeknight: "chartClosed", weekend: "chartWeekend" };
const BAND_OPACITY: Record<Exclude<SessionKind, "open">, number> = { weeknight: 0.09, weekend: 0.18 };

/** Price line with every hour Wall Street is closed shaded. */
export function SessionChart({ points, fmt, lang }: { points: ChartPoint[]; fmt: (usd: number) => string; lang: Lang }) {
  const [hover, setHover] = useState<number | null>(null);
  if (points.length < 2) return <div className="h-48 rounded-xl bg-bg/50" />;
  const t0 = points[0].t, t1 = points[points.length - 1].t;
  const ps = points.map((x) => x.p);
  const lo = Math.min(...ps), hi = Math.max(...ps);
  const x = (time: number) => PAD + ((time - t0) / (t1 - t0)) * (W - 2 * PAD);
  const y = (p: number) => H - PAD - ((p - lo) / (hi - lo || 1)) * (H - 2 * PAD);
  const line = points.map((q, i) => `${i ? "L" : "M"}${x(q.t).toFixed(1)},${y(q.p).toFixed(1)}`).join(" ");
  // closed-market bands
  const bands: { from: number; to: number; kind: Exclude<SessionKind, "open"> }[] = [];
  let start: { t: number; kind: Exclude<SessionKind, "open"> } | null = null;
  points.forEach((q, i) => {
    if (q.s !== "open" && start === null) start = { t: q.t, kind: q.s };
    if ((q.s === "open" || i === points.length - 1) && start !== null) {
      bands.push({ from: start.t, to: q.t, kind: start.kind });
      start = null;
    }
  });
  const nearest = (clientX: number, el: SVGSVGElement) => {
    const r = el.getBoundingClientRect();
    const time = t0 + ((clientX - r.left) / r.width) * (t1 - t0);
    let best = 0;
    points.forEach((q, i) => {
      if (Math.abs(q.t - time) < Math.abs(points[best].t - time)) best = i;
    });
    setHover(best);
  };
  const h = hover !== null ? points[hover] : null;
  const when = new Intl.DateTimeFormat(lang === "ko" ? "ko-KR" : "en-GB", { timeZone: "Asia/Seoul", weekday: "short", hour: "2-digit", minute: "2-digit" });
  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-56 w-full touch-pan-y"
        preserveAspectRatio="none"
        role="img"
        aria-label={t("chartAlt", lang, { n: CHART_DAYS, price: fmt(points[points.length - 1].p) })}
        onPointerMove={(e) => nearest(e.clientX, e.currentTarget)}
        onPointerDown={(e) => nearest(e.clientX, e.currentTarget)}
        onPointerLeave={() => setHover(null)}
      >
        {bands.map((b, i) => (
          <rect key={i} x={x(b.from)} y={0} width={Math.max(1, x(b.to) - x(b.from))} height={H} fill="var(--accent)" fillOpacity={BAND_OPACITY[b.kind]} />
        ))}
        <path d={line} fill="none" stroke="var(--text)" strokeWidth={2} vectorEffect="non-scaling-stroke" />
        {h && <line x1={x(h.t)} x2={x(h.t)} y1={0} y2={H} stroke="var(--accent)" strokeWidth={1} vectorEffect="non-scaling-stroke" />}
      </svg>
      {h && (
        <div className="pointer-events-none absolute left-2 top-2 rounded-lg bg-bg/90 px-2 py-1 text-xs tabular">
          {when.format(h.t)} KST · {fmt(h.p)} · {t(SESSION_LABEL[h.s], lang)}
        </div>
      )}
    </div>
  );
}
