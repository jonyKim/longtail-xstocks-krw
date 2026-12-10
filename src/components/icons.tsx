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
export const Star = ({ className = "h-3.5 w-3.5", label }: P & { label: string }) => (
  <svg viewBox="0 0 24 24" className={className} role="img" aria-label={label} fill="currentColor">
    <path d="m12 2.5 2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z" />
  </svg>
);

/** A small (i) that explains a term on hover, focus or tap. */
export function InfoTip({ text, label, below = false, end = false }: { text: string; label: string; below?: boolean; end?: boolean }) {
  return (
    <span className="group relative inline-flex align-middle">
      <button type="button" aria-label={label} className="grid h-5 w-5 place-items-center rounded-full text-muted hover:text-text focus:text-text focus:outline-none focus-visible:ring-2 focus-visible:ring-accent" onClick={(e) => e.preventDefault()}>
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" aria-hidden fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
          <circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" />
        </svg>
      </button>
      <span role="tooltip" className={`pointer-events-none invisible absolute z-20 w-64 ${below ? `${end ? "right-0" : "left-0"} top-full mt-2` : "bottom-full left-1/2 mb-2 -translate-x-1/2"} rounded-xl border border-line bg-panel-2 p-3 text-left text-xs font-normal normal-case leading-relaxed tracking-normal text-text opacity-0 shadow-xl transition group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100`}>
        {text}
      </span>
    </span>
  );
}
