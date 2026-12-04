"use client";

import Link from "next/link";
import { useState } from "react";
import { MONTHS, MONTHS_SHORT, formatNumber } from "@/lib/format";

/**
 * Havi összeg az utolsó 6 hónapban, oszlopokkal. A nézett hónap teli színű, a többi
 * halványabb; rámutatva/koppintva megjelenik az összeg, koppintásra arra a hónapra ugrik.
 */
export function TrendBars({
  trend,
  current,
  hrefFor,
  label,
}: {
  trend: { start: string; month: number; total: number }[];
  current: string;
  hrefFor: (start: string) => string;
  label: string;
}) {
  const [hover, setHover] = useState<string | null>(null);
  const max = Math.max(...trend.map((t) => t.total), 1);
  const shown = trend.find((t) => t.start === (hover ?? current)) ?? trend.at(-1)!;
  const avg = trend.slice(0, -1).filter((t) => t.total > 0);
  const avgVal = avg.length ? avg.reduce((s, t) => s + t.total, 0) / avg.length : null;
  const H = 96;
  return (
    <section className="flex flex-col gap-3 rounded-[28px] border border-card-border bg-card p-[18px]">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-[15px] font-extrabold">{label}</h2>
        <span className="text-xs font-bold text-muted" aria-live="polite">
          {MONTHS[shown.month]}: <b className="text-ink">{formatNumber(shown.total)} Ft</b>
        </span>
      </div>
      <div className="relative" style={{ height: H + 22 }}>
        {avgVal !== null && (
          <div
            className="pointer-events-none absolute inset-x-0 border-t border-dashed border-faint/60"
            style={{ top: H - (avgVal / max) * H }}
            aria-hidden
          >
            <span className="absolute -top-4 right-0 text-[10px] font-bold text-muted">átlag</span>
          </div>
        )}
        <ul className="absolute inset-0 grid grid-cols-6 items-end gap-2" role="list">
          {trend.map((t) => {
            const on = t.start === current;
            const h = t.total > 0 ? Math.max((t.total / max) * H, 4) : 2;
            return (
              <li key={t.start} className="flex h-full flex-col items-center justify-end gap-1.5">
                <Link
                  href={hrefFor(t.start)}
                  replace
                  scroll={false}
                  onPointerEnter={() => setHover(t.start)}
                  onPointerLeave={() => setHover(null)}
                  onFocus={() => setHover(t.start)}
                  onBlur={() => setHover(null)}
                  aria-label={`${MONTHS[t.month]}: ${formatNumber(t.total)} forint`}
                  aria-current={on ? "page" : undefined}
                  className="flex w-full flex-1 items-end justify-center"
                >
                  <span
                    className={`block w-full max-w-9 rounded-t-[4px] transition-opacity ${on ? "bg-accent" : "bg-accent opacity-35"} ${
                      hover === t.start && !on ? "opacity-70" : ""
                    }`}
                    style={{ height: h }}
                  />
                </Link>
                <span className={`text-[11px] ${on ? "font-extrabold text-ink" : "font-bold text-muted"}`}>
                  {MONTHS_SHORT[t.month]}
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
