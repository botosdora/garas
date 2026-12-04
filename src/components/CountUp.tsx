"use client";

import { useEffect, useState } from "react";
import { formatNumber } from "@/lib/format";

/** Szám, ami megjelenéskor 0-ról „felpörög” a végértékre (mozgáscsökkentésnél azonnal áll). */
export function CountUp({ value, suffix = "", duration = 700 }: { value: number; suffix?: string; duration?: number }) {
  const [shown, setShown] = useState(value);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || value === 0) return;
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      setShown(Math.round(value * eased));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);
  return (
    <span aria-label={`${formatNumber(value)}${suffix}`}>
      <span aria-hidden>
        {formatNumber(shown)}
        {suffix}
      </span>
    </span>
  );
}
