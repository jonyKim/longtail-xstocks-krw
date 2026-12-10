"use client";
import { useState } from "react";

type Pt = { t: number; p: number; s: "open" | "weeknight" | "weekend" };

/** Price line with every hour Wall Street is closed shaded. */
export function SessionChart({ points, fmt }: { points: Pt[]; fmt: (usd: number) => string }) {
  const [hover, setHover] = useState<number | null>(null);
  if (points.length < 2) return <div className="h-48 rounded-xl bg-bg/50" />;
  const W = 800, H = 220, P = 8;
  const t0 = points[0].t, t1 = points[points.length - 1].t;
  const ps = points.map((x) => x.p);
  const lo = Math.min(...ps), hi = Math.max(...ps);
  const x = (t: number) => P + ((t - t0) / (t1 - t0)) * (W - 2 * P);
  const y = (p: number) => H - P - ((p - lo) / (hi - lo || 1)) * (H - 2 * P);
  const line = points.map((q, i) => `${i ? "L" : "M"}${x(q.t).toFixed(1)},${y(q.p).toFixed(1)}`).join(" ");
  // closed-market bands
  const bands: [number, number, string][] = [];
  let start: number | null = null;
  let kind = "";
  points.forEach((q, i) => {
    const closed = q.s !== "open";
    if (closed && start === null) { start = q.t; kind = q.s; }
    if ((!closed || i === points.length - 1) && start !== null) { bands.push([start, q.t, kind]); start = null; }
  });
  const h = hover !== null ? points[hover] : null;
  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-56 w-full"
        preserveAspectRatio="none"
        onMouseMove={(e) => {
          const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
          const tt = t0 + ((e.clientX - r.left) / r.width) * (t1 - t0);
          let best = 0;
          points.forEach((q, i) => { if (Math.abs(q.t - tt) < Math.abs(points[best].t - tt)) best = i; });
          setHover(best);
        }}
        onMouseLeave={() => setHover(null)}
      >
        {bands.map(([a, b, k], i) => (
          <rect key={i} x={x(a)} y={0} width={Math.max(1, x(b) - x(a))} height={H} fill={k === "weekend" ? "#ffd1662e" : "#ffd16617"} />
        ))}
        <path d={line} fill="none" stroke="#e8ecf6" strokeWidth={2} vectorEffect="non-scaling-stroke" />
        {h && <line x1={x(h.t)} x2={x(h.t)} y1={0} y2={H} stroke="#ffd166" strokeWidth={1} vectorEffect="non-scaling-stroke" />}
      </svg>
      {h && (
        <div className="pointer-events-none absolute left-2 top-2 rounded-lg bg-bg/90 px-2 py-1 text-xs tabular">
          {new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Seoul", weekday: "short", hour: "2-digit", minute: "2-digit" }).format(h.t)} KST ·{" "}
          {fmt(h.p)} · {h.s === "open" ? "US open" : h.s === "weekend" ? "weekend" : "US closed"}
        </div>
      )}
    </div>
  );
}
