// Small inline SVG icons, so the UI never relies on emoji or font glyphs.
type P = { className?: string };

export function LogoMark({ className = "h-7 w-7" }: P) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <mask id="bj-moon">
        <rect width="64" height="64" fill="#fff" />
        <circle cx="34" cy="23" r="15" fill="#000" />
      </mask>
      <circle cx="25" cy="33" r="18" fill="var(--accent)" mask="url(#bj-moon)" />
      <rect x="50.25" y="25" width="1.5" height="28" rx=".75" fill="var(--up)" />
      <rect x="47.5" y="30" width="7" height="16" rx="1.5" fill="var(--up)" />
    </svg>
  );
}

const stroke = { fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };

export const ArrowUpRight = ({ className = "h-4 w-4" }: P) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden {...stroke}><path d="M7 17 17 7M8 7h9v9" /></svg>
);
export const ArrowLeft = ({ className = "h-4 w-4" }: P) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden {...stroke}><path d="M19 12H5m6-6-6 6 6 6" /></svg>
);
export const ArrowRight = ({ className = "h-4 w-4" }: P) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden {...stroke}><path d="M5 12h14m-6-6 6 6-6 6" /></svg>
);
export const Star = ({ className = "h-3.5 w-3.5" }: P) => (
  <svg viewBox="0 0 24 24" className={className} aria-label="Best" fill="currentColor">
    <path d="m12 2.5 2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z" />
  </svg>
);
