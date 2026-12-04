"use client";

import { useRef, useState } from "react";
import { MONTHS_SHORT, formatNumber } from "@/lib/format";

/** Havi vonaldiagram a neon kártyán: rácsvonalak millió forintban, az utolsó pont kiemelve. */
export function WealthChart({ points }: { points: { month: number; total: number }[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const W = 354;
  const H = 190;
  const left = 44;
  const top = 16;
  const bottom = 160;
  const values = points.map((p) => p.total);
  let min = Math.min(...values);
  let max = Math.max(...values);
  if (max === min) {
    max += Math.max(Math.abs(max) * 0.1, 100_000);
    min -= Math.max(Math.abs(min) * 0.1, 100_000);
  }
  // Kerek rácslépés (1–2–5 × 10^n)
  const rawStep = (max - min) / 3;
  const mag = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= rawStep)!;
  const lo = Math.floor(min / step) * step;
  const hi = Math.ceil(max / step) * step;
  const y = (v: number) => bottom - ((v - lo) / (hi - lo)) * (bottom - top);
  const x = (i: number) => left + 8 + (i / (points.length - 1)) * (W - left - 18);
  const grid: number[] = [];
  for (let v = lo; v <= hi + step / 2; v += step) grid.push(v);
  const fmt = (v: number) =>
    v === 0
      ? "0"
      : Math.abs(hi) >= 1_000_000
      ? `${(v / 1_000_000).toLocaleString("hu-HU", { maximumFractionDigits: 1 })} M`
      : `${Math.round(v / 1000).toLocaleString("hu-HU")} e`;
  const line = points.map((p, i) => `${x(i).toFixed(1)},${y(p.total).toFixed(1)}`).join(" ");
  const last = points.length - 1;
  const labelEvery = Math.ceil(points.length / 7);
  // Rámutatás: a legközelebbi hónap kiválasztása a mutató vízszintes helye alapján
  function pick(clientX: number) {
    const r = svgRef.current?.getBoundingClientRect();
    if (!r) return;
    const vx = ((clientX - r.left) / r.width) * W;
    let best = 0;
    for (let i = 0; i < points.length; i++) if (Math.abs(x(i) - vx) < Math.abs(x(best) - vx)) best = i;
    setHover(best);
  }
  const hv = hover !== null ? points[hover] : null;
  const tipW = 112;
  const tipX = hover !== null ? Math.min(Math.max(x(hover) - tipW / 2, left), W - tipW) : 0;
  return (
    <svg
      ref={svgRef}
      onPointerMove={(e) => pick(e.clientX)}
      onPointerDown={(e) => pick(e.clientX)}
      onPointerLeave={() => setHover(null)}
      style={{ touchAction: "pan-y" }}
      width="100%"
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={`Vagyon havonta: ${points.map((p) => `${MONTHS_SHORT[p.month]} ${formatNumber(p.total)} Ft`).join(", ")}`}
    >
      {grid.map((v) => (
        <g key={v}>
          <line x1={left} x2={W} y1={y(v)} y2={y(v)} stroke="#121212" strokeOpacity="0.12" />
          <text x="0" y={y(v) + 4} fontSize="11" fontWeight="700" fill="#3D4A12">
            {fmt(v)}
          </text>
        </g>
      ))}
      <path
        d={`M${x(0)},${y(points[0].total)} L${line.split(" ").slice(1).join(" L")} L${x(last)},${bottom} L${x(0)},${bottom} Z`}
        fill="#121212"
        fillOpacity="0.08"
      />
      <polyline points={line} fill="none" stroke="#121212" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
      {points.map((p, i) =>
        i === last ? (
          <g key={i}>
            <circle cx={x(i)} cy={y(p.total)} r="7" fill="#121212" />
            <circle cx={x(i)} cy={y(p.total)} r="3" fill="#D8F65C" />
          </g>
        ) : (
          points.length <= 13 && <circle key={i} cx={x(i)} cy={y(p.total)} r="4" fill="#121212" />
        ),
      )}
      {points.map(
        (p, i) =>
          (i === last || (i % labelEvery === 0 && last - i >= labelEvery / 2)) && (
            <text
              key={`l${i}`}
              x={x(i)}
              y={H - 4}
              textAnchor={i === last ? "end" : "middle"}
              fontSize="11"
              fontWeight={i === last ? 800 : 700}
              fill={i === last ? "#121212" : "#3D4A12"}
            >
              {MONTHS_SHORT[p.month]}
            </text>
          ),
      )}
      {hv && hover !== null && (
        <g pointerEvents="none">
          <line x1={x(hover)} x2={x(hover)} y1={top - 6} y2={bottom} stroke="#121212" strokeOpacity="0.35" strokeWidth="1.5" />
          <circle cx={x(hover)} cy={y(hv.total)} r="6" fill="#121212" stroke="#D8F65C" strokeWidth="2" />
          <rect x={tipX} y={Math.max(y(hv.total) - 46, 0)} width={tipW} height="34" rx="10" fill="#121212" />
          <text x={tipX + tipW / 2} y={Math.max(y(hv.total) - 46, 0) + 14} textAnchor="middle" fontSize="10" fontWeight="700" fill="#B8B8B2">
            {MONTHS_SHORT[hv.month]}
          </text>
          <text x={tipX + tipW / 2} y={Math.max(y(hv.total) - 46, 0) + 28} textAnchor="middle" fontSize="12" fontWeight="800" fill="#D8F65C">
            {formatNumber(hv.total)} Ft
          </text>
        </g>
      )}
    </svg>
  );
}
