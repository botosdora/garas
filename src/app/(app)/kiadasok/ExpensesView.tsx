"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { CategoryIcon } from "@/components/CategoryIcon";
import { MONTHS, formatNumber, formatShortDate } from "@/lib/format";
import { addDays } from "@/lib/dates";
import type { ExpenseItem } from "@/lib/expenses";
import { TrendBars } from "./TrendBars";

// A kategóriák színei a kördiagramon, nagyság szerinti sorrendben.
// A kategóriák színei: rögzített, színtévesztőkre ellenőrzött paletta (globals.css --series-1…8);
// a kategória a sorrendje alapján kapja, a 8 utániak semleges szürkét.
const seriesColor = (idx: number) => (idx >= 0 ? `var(--series-${idx + 1})` : "var(--faint)");
// Lefúrva (alkategóriák) ugyanaz a szín, egyre halványabban.
const SHADES = [1, 0.7, 0.47, 0.3, 0.2, 0.14];
const WEEKDAYS = ["Vasárnap", "Hétfő", "Kedd", "Szerda", "Csütörtök", "Péntek", "Szombat"];

type Group = { key: string; name: string; amount: number; color: string; opacity: number };

function sumBy(items: ExpenseItem[], keyOf: (i: ExpenseItem) => string, nameOf: (i: ExpenseItem) => string) {
  const map = new Map<string, { name: string; amount: number }>();
  for (const i of items) {
    const k = keyOf(i);
    const g = map.get(k) ?? { name: nameOf(i), amount: 0 };
    g.amount += i.amount;
    map.set(k, g);
  }
  return [...map].map(([key, g]) => ({ key, ...g })).sort((a, b) => b.amount - a.amount);
}

export function ExpensesView({
  today,
  period,
  label,
  prevStart,
  nextStart,
  isCurrent,
  items,
  kind,
  trend,
}: {
  today: string;
  period: { start: string };
  label: { month: number; year: number };
  prevStart: string;
  nextStart: string | null;
  isCurrent: boolean;
  items: ExpenseItem[];
  kind: "expense" | "income";
  trend: { start: string; month: number; total: number }[];
}) {
  const inc = kind === "income";
  // a hivatkozások megtartják, hogy kiadást vagy bevételt nézünk
  const q = (ho?: string) => {
    const p = new URLSearchParams();
    if (inc) p.set("tipus", "bevetel");
    if (ho) p.set("ho", ho);
    const s = p.toString();
    return `/kiadasok${s ? `?${s}` : ""}`;
  };
  const [noFixed, setNoFixed] = useState(false);
  const [drill, setDrill] = useState<string | null>(null);

  const visible = noFixed ? items.filter((i) => !i.recurring) : items;
  const tops = sumBy(visible, (i) => i.topId ?? "egyeb", (i) => i.topName);
  const colorOf = new Map(
    visible.map((i) => [i.topId ?? "egyeb", seriesColor(i.colorIdx)] as const),
  );
  const drilled = drill !== null && tops.some((t) => t.key === drill);
  const drillName = drilled ? tops.find((t) => t.key === drill)!.name : "";
  const inDrill = drilled ? visible.filter((i) => (i.topId ?? "egyeb") === drill) : visible;

  const groups: Group[] = drilled
    ? sumBy(inDrill, (i) => i.subName ?? "", (i) => i.subName ?? "Általános").map((g, n) => ({
        ...g,
        color: colorOf.get(drill!)!,
        opacity: SHADES[Math.min(n, SHADES.length - 1)],
      }))
    : tops.map((t) => ({ ...t, color: colorOf.get(t.key)!, opacity: 1 }));
  const total = groups.reduce((s, g) => s + g.amount, 0);
  const largest = groups[0]?.amount ?? 1;

  const back = q(isCurrent ? undefined : period.start);
  const days = new Map<string, ExpenseItem[]>();
  for (const i of inDrill) days.set(i.date, [...(days.get(i.date) ?? []), i]);

  function dayLabel(iso: string) {
    const [y, m, d] = iso.split("-").map(Number);
    const name =
      iso === today ? "Ma" : iso === addDays(today, -1) ? "Tegnap" : WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
    return `${name} · ${formatShortDate(iso)}`;
  }

  return (
    <main className="flex flex-col gap-3.5 px-4 pt-1 pb-[110px]">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center rounded-full bg-card p-1">
          <Link
            href={q(prevStart)}
            aria-label="Előző hónap"
            className="flex size-9 items-center justify-center rounded-full"
          >
            <ChevronLeft aria-hidden size={18} strokeWidth={2.6} />
          </Link>
          <span className="px-1.5 text-sm font-extrabold">
            {label.year}. {MONTHS[label.month]}
          </span>
          {nextStart ? (
            <Link
              href={q(nextStart > today ? undefined : nextStart)}
              aria-label="Következő hónap"
              className="flex size-9 items-center justify-center rounded-full"
            >
              <ChevronRight aria-hidden size={18} strokeWidth={2.6} />
            </Link>
          ) : (
            <span aria-hidden className="flex size-9 items-center justify-center text-faint opacity-50">
              <ChevronRight size={18} strokeWidth={2.6} />
            </span>
          )}
        </div>
        <button
          type="button"
          aria-pressed={noFixed}
          onClick={() => {
            setNoFixed(!noFixed);
            setDrill(null);
          }}
          className={`h-9 rounded-full border-[1.5px] px-3.5 text-xs font-extrabold ${
            noFixed ? "border-hero bg-hero text-neon" : "border-line"
          }`}
        >
          Rendszeres nélkül
        </button>
      </div>

      {!isCurrent && (
        <Link
          href={`/kiadasok/zaras?ho=${period.start}`}
          className="flex items-center justify-between rounded-[22px] border border-hero-border bg-hero px-4 py-3.5 text-hero-ink"
        >
          <span className="text-sm font-extrabold">{label.year}. {MONTHS[label.month]} – havi zárás</span>
          <ChevronRight aria-hidden size={18} className="text-neon" />
        </Link>
      )}
      {trend.some((t) => t.total > 0) && (
        <TrendBars
          trend={trend}
          current={period.start}
          label={inc ? "Bevétel havonta" : "Kiadás havonta"}
          hrefFor={(st) => q(st === trend.at(-1)?.start && isCurrent ? undefined : st)}
        />
      )}
      {visible.length === 0 ? (
        <section className="rounded-[28px] border border-card-border bg-card p-5 text-sm text-muted">
          {items.length === 0
            ? `Ebben a hónapban még nincs ${inc ? "bevétel" : "kiadás"}. A + gombbal rögzíthetsz.`
            : `Ebben a hónapban csak rendszeres ${inc ? "bevétel" : "kiadás"} volt.`}
        </section>
      ) : (
        <>
          <section className="flex flex-col gap-4 rounded-[28px] border border-card-border bg-card p-[18px]">
            <div className="flex min-h-8 items-center">
              {drilled ? (
                <button
                  type="button"
                  onClick={() => setDrill(null)}
                  className="flex h-8 items-center gap-1 rounded-full bg-soft pr-3 pl-2 text-[13px] font-extrabold"
                >
                  <ChevronLeft aria-hidden size={16} strokeWidth={2.6} />
                  Összes kategória
                </button>
              ) : (
                <span className="text-[13px] font-bold text-muted">Koppints egy kategóriára a részletekért</span>
              )}
            </div>

            <Donut
              groups={groups}
              total={total}
              centerLabel={drilled ? drillName : noFixed ? (inc ? "Egyedi bevétel" : "Változó kiadás") : inc ? "Összes bevétel" : "Összes kiadás"}
              onPick={drilled ? undefined : (key) => setDrill(key)}
            />

            <ul className="flex flex-col gap-1">
              {groups.map((g) => {
                const content = (
                  <>
                    <span className="flex w-full justify-between gap-2 text-sm">
                      <span className="flex items-center gap-2 font-extrabold">
                        <span
                          className="inline-block size-2.5 rounded-full"
                          style={{ background: g.color, opacity: g.opacity }}
                        />
                        {g.name}
                      </span>
                      <span className="font-bold whitespace-nowrap">
                        {formatNumber(g.amount)} Ft{" "}
                        <span className="font-semibold text-faint">· {Math.round((g.amount / total) * 100)}%</span>
                      </span>
                    </span>
                    <span className="block h-1.5 w-full rounded-[3px] bg-soft">
                      <span
                        className="block h-1.5 rounded-[3px]"
                        style={{ width: `${(g.amount / largest) * 100}%`, background: g.color, opacity: g.opacity }}
                      />
                    </span>
                  </>
                );
                return (
                  <li key={g.key}>
                    {drilled ? (
                      <div className="flex flex-col gap-1.5 px-1 py-2">{content}</div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setDrill(g.key)}
                        className="flex w-full flex-col gap-1.5 rounded-xl px-1 py-2 text-left active:bg-soft"
                      >
                        {content}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>

          <section className="flex flex-col gap-2.5">
            <div className="flex items-baseline justify-between px-1">
              <h2 className="text-[17px] font-extrabold">Tételek</h2>
              <span className="text-xs font-bold text-muted">
                {drilled ? `Csak: ${drillName}` : `${inDrill.length} tétel`}
              </span>
            </div>
            {[...days].map(([date, list]) => (
              <div key={date} className="flex flex-col rounded-[22px] border border-card-border bg-card px-3.5 py-1.5">
                <div className="flex justify-between pt-2.5 pb-1.5 text-xs font-extrabold text-muted">
                  <span>{dayLabel(date)}</span>
                  <span>{formatNumber(list.reduce((s, i) => s + i.amount, 0))} Ft</span>
                </div>
                <ul>
                  {list.map((i) => {
                    const color = seriesColor(i.colorIdx);
                    const row = (
                      <>
                        <span
                          className="flex size-10 flex-none items-center justify-center rounded-[14px]"
                          style={{ background: `color-mix(in srgb, ${color} 16%, transparent)` }}
                        >
                          <CategoryIcon name={i.topIcon} size={18} />
                        </span>
                        <span className="flex min-w-0 flex-1 flex-col gap-px">
                          <span className="truncate text-sm font-extrabold">{i.title}</span>
                          <span className="truncate text-xs text-muted">
                            {i.subName ? `${i.topName} › ${i.subName}` : i.topName}
                            {i.note ? ` · ${i.note}` : ""}
                          </span>
                        </span>
                        <span className="flex flex-col items-end gap-[3px]">
                          <span className={`text-sm font-extrabold whitespace-nowrap ${inc ? "text-positive" : ""}`}>
                            {inc ? "+" : "−"}
                            {formatNumber(i.amount)}
                          </span>
                          {i.recurring && (
                            <span className="rounded-full bg-hero px-[7px] py-0.5 text-[10px] font-extrabold text-neon">
                              rendszeres
                            </span>
                          )}
                        </span>
                      </>
                    );
                    return (
                      <li key={i.key} className="border-t border-line first:border-t-0">
                        {i.id ? (
                          <Link
                            href={`/rogzites?id=${i.id}&vissza=${encodeURIComponent(back)}`}
                            className="flex items-center gap-3 py-[9px]"
                          >
                            {row}
                          </Link>
                        ) : (
                          <div className="flex items-center gap-3 py-[9px]">{row}</div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </section>
        </>
      )}
    </main>
  );
}

function Donut({
  groups,
  total,
  centerLabel,
  onPick,
}: {
  groups: Group[];
  total: number;
  centerLabel: string;
  onPick?: (key: string) => void;
}) {
  const R = 84;
  const C = 2 * Math.PI * R;
  const lens = groups.map((g) => (total > 0 ? (g.amount / total) * C : 0));
  const starts = lens.map((_, i) => lens.slice(0, i).reduce((a, b) => a + b, 0));
  return (
    <div className="relative size-[220px] self-center">
      <svg
        width="220"
        height="220"
        viewBox="0 0 220 220"
        role="img"
        aria-label={groups.map((g) => `${g.name} ${formatNumber(g.amount)} forint`).join(", ")}
      >
        <circle cx="110" cy="110" r={R} fill="none" stroke="var(--soft)" strokeWidth="26" />
        {groups.map((g, i) => {
          const len = lens[i];
          const gap = groups.length > 1 ? Math.min(3, len / 3) : 0;
          return (
            <circle
              key={g.key}
              cx="110"
              cy="110"
              r={R}
              fill="none"
              stroke={g.color}
              strokeOpacity={g.opacity}
              strokeWidth="26"
              strokeDasharray={`${Math.max(len - gap, 0.1)} ${C}`}
              strokeDashoffset={-starts[i]}
              transform="rotate(-90 110 110)"
              onClick={onPick ? () => onPick(g.key) : undefined}
              className={onPick ? "cursor-pointer" : undefined}
            />
          );
        })}
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-0.5 px-10 text-center">
        <span className="text-[13px] font-bold text-muted">{centerLabel}</span>
        <span className="font-display text-2xl font-semibold tracking-[-0.02em]">{formatNumber(total)}</span>
        <span className="text-xs font-semibold text-faint">Ft</span>
      </div>
    </div>
  );
}
