import { useId } from "react";

/**
 * A „lyukas garas”: érme négyszögletes lyukkal. A lyukon és a peremen át a háttér látszik,
 * ezért bármilyen háttéren jó. Világos témában fekete, sötétben neon (globals.css: --logo-coin).
 */
export function Coin({ size = 28, className }: { size?: number | string; className?: string }) {
  const id = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 60 60" aria-hidden className={className}>
      <mask id={id}>
        <circle cx="30" cy="30" r="29" fill="#fff" />
        <circle cx="30" cy="30" r="22.5" fill="none" stroke="#000" strokeOpacity="0.22" strokeWidth="2.2" />
        <rect x="21.5" y="21.5" width="17" height="17" rx="3.5" fill="#000" />
      </mask>
      <rect width="60" height="60" mask={`url(#${id})`} style={{ fill: "var(--logo-coin)" }} />
    </svg>
  );
}

/**
 * Logó: érme + „garas” felirat. A méretet a betűméret adja (className, pl. text-2xl).
 * onDark: fekete (hero) kártyán az érme mindkét témában neon.
 */
export function Logo({ className = "text-2xl", onDark = false }: { className?: string; onDark?: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-[0.3em] font-display font-bold tracking-[-0.03em] ${className}`}
      style={onDark ? ({ "--logo-coin": "var(--neon)" } as React.CSSProperties) : undefined}
    >
      <Coin size="1.15em" className="shrink-0" />
      <span className="leading-none">garas</span>
    </span>
  );
}
