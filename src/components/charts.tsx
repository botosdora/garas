// Egyszerű SVG diagramok (gyűrű, félkör, téglaház) a Lendület vázlatok alapján.

const clamp = (n: number) => Math.max(0, Math.min(1, n));

export function Ring({
  r,
  pct,
  color,
  track,
  width = 9,
  size,
}: {
  r: number;
  pct: number;
  color: string;
  track: string;
  width?: number;
  size: number;
}) {
  const c = 2 * Math.PI * r;
  const half = size / 2;
  return (
    <>
      <circle cx={half} cy={half} r={r} fill="none" style={{ stroke: track }} strokeWidth={width} />
      {pct > 0 && (
        <circle
          cx={half}
          cy={half}
          r={r}
          fill="none"
          style={{ stroke: color }}
          strokeWidth={width}
          strokeLinecap="round"
          strokeDasharray={`${clamp(pct) * c} ${c}`}
          transform={`rotate(-90 ${half} ${half})`}
        />
      )}
    </>
  );
}

export function SmallRing({ pct, color, track, label }: { pct: number; color: string; track: string; label: string }) {
  return (
    <svg width="60" height="60" viewBox="0 0 60 60" role="img" aria-label={label}>
      <Ring size={60} r={24} width={7} pct={pct} color={color} track={track} />
      <text x="30" y="34" textAnchor="middle" fontSize="12" fontWeight="800" fill="currentColor">
        {Math.round(pct * 100)}%
      </text>
    </svg>
  );
}

export function HalfGauge({ pct, color, label }: { pct: number; color: string; label: string }) {
  const len = Math.PI * 43;
  return (
    <svg width="110" height="62" viewBox="0 0 110 62" role="img" aria-label={label}>
      <path d="M12 54 A43 43 0 0 1 98 54" fill="none" style={{ stroke: "var(--line)" }} strokeWidth="9" strokeLinecap="round" />
      {pct > 0 && (
        <path
          d="M12 54 A43 43 0 0 1 98 54"
          fill="none"
          style={{ stroke: color }}
          strokeWidth="9"
          strokeLinecap="round"
          strokeDasharray={`${clamp(pct) * len} ${len}`}
        />
      )}
      <text x="55" y="52" textAnchor="middle" className="font-display" fontSize="18" fontWeight="600" fill="currentColor">
        {Math.round(pct * 100)}%
      </text>
    </svg>
  );
}

/**
 * Téglánként épülő ház: alulról felfelé, soronként váltakozó kötésben.
 * Minden tégla a cél egy-egy részét jelenti; a teli téglák a haladást mutatják.
 */
export function BrickHouse({ pct, label, width = 150 }: { pct: number; label: string; width?: number }) {
  const rows = 6;
  const bricks: { x: number; y: number; w: number }[] = [];
  for (let row = 0; row < rows; row++) {
    const y = 110 - row * 12;
    const offset = row % 2 === 1;
    const widths = offset ? [9, 20, 20, 20, 20, 9] : [20, 20, 20, 20, 20];
    let x = 21;
    for (const w of widths) {
      bricks.push({ x, y, w });
      x += w + 2;
    }
  }
  const filled = Math.floor(clamp(pct) * bricks.length);
  return (
    <svg width={width} height={(width * 130) / 150} viewBox="0 0 150 130" role="img" aria-label={label}>
      <line x1="4" y1="122" x2="146" y2="122" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <rect x="104" y="26" width="12" height="22" fill="none" style={{ stroke: "var(--faint)" }} strokeWidth="1.5" strokeDasharray="3 3" />
      <path d="M12 46 L75 8 L138 46" fill="none" style={{ stroke: "var(--faint)" }} strokeWidth="2.5" strokeLinejoin="round" strokeDasharray="5 4" />
      {bricks.map((b, i) =>
        i < filled ? (
          <rect key={i} x={b.x} y={b.y} width={b.w} height="11" rx="2" style={{ fill: "var(--accent)" }} />
        ) : (
          <rect key={i} x={b.x} y={b.y} width={b.w} height="11" rx="2" fill="none" style={{ stroke: "var(--faint)" }} strokeOpacity="0.6" strokeDasharray="3 2" />
        ),
      )}
      <rect x="65" y="94" width="20" height="27" rx="3" style={{ fill: "var(--card)" }} stroke="currentColor" strokeWidth="2" />
      <circle cx="80" cy="108" r="1.6" fill="currentColor" />
    </svg>
  );
}

/** Kis vonaldiagram a vagyon alakulásához (értékek időrendben). */
export function Sparkline({ values, label }: { values: number[]; label: string }) {
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * 320, 62 - ((v - min) / span) * 52] as const);
  const line = pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const last = pts[pts.length - 1];
  return (
    <svg width="100%" height="70" viewBox="0 0 320 70" preserveAspectRatio="none" role="img" aria-label={label}>
      <path d={`M${line.replaceAll(" ", " L")} L320,70 L0,70 Z`} fill="#121212" fillOpacity="0.08" />
      <polyline points={line} fill="none" stroke="#121212" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={Math.min(last[0], 314)} cy={last[1]} r="6" fill="#121212" />
    </svg>
  );
}

/** A ház téglái összesen (a „X tégla a Y-ből” felirathoz). */
export const BRICK_COUNT = 33;
