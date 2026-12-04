import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight, TrendingDown, TrendingUp } from "lucide-react";
import { SubPageHeader } from "@/components/SubPageHeader";
import { requireLedger } from "@/lib/session";
import { loadMonthClose } from "@/lib/monthclose";
import { MONTHS, article, capitalize, formatFt, formatNumber, monthAllative } from "@/lib/format";

export const metadata: Metadata = { title: "Havi zárás · Garas" };

const seriesColor = (idx: number) => (idx >= 0 ? `var(--series-${idx + 1})` : "var(--faint)");
const signed = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${formatFt(Math.abs(n))}`;

export default async function MonthClosePage({ searchParams }: { searchParams: Promise<{ ho?: string }> }) {
  const { ho } = await searchParams;
  const { ledger } = await requireLedger();
  const c = await loadMonthClose(ledger.ledger_id, ledger.month_start_day, ho);
  const monthName = MONTHS[c.label.month];
  const prevName = MONTHS[c.prevLabel.month];
  const max = Math.max(...c.categories.map((x) => Math.max(x.amount, x.previous)), 1);
  const expChange = c.prevExpense > 0 ? (c.expense - c.prevExpense) / c.prevExpense : null;

  const tiles = [
    { label: "Bevétel", value: formatFt(c.income) },
    {
      label: "Kiadás",
      value: formatFt(c.expense),
      note:
        expChange !== null
          ? `${expChange > 0 ? "+" : "−"}${Math.abs(Math.round(expChange * 100))}% ${monthAllative(c.prevLabel.month)} képest`
          : undefined,
    },
    { label: "Félretéve", value: formatFt(Math.max(c.saved, 0)) },
    { label: "Vagyon változása", value: signed(c.wealthChange) },
  ];

  return (
    <>
      <SubPageHeader back="/kiadasok" title="Havi zárás" />
      <main className="flex flex-col gap-3.5 px-4 pt-3 pb-[110px]">
        <div className="flex items-center justify-between rounded-full bg-card p-1">
          <Link href={`/kiadasok/zaras?ho=${c.prevStart}`} aria-label="Előző hónap" className="flex size-9 items-center justify-center rounded-full">
            <ChevronLeft aria-hidden size={18} strokeWidth={2.6} />
          </Link>
          <span className="text-sm font-extrabold">
            {c.label.year}. {monthName}
            {c.isCurrent ? " (folyamatban)" : ""}
          </span>
          {c.nextStart ? (
            <Link href={`/kiadasok/zaras?ho=${c.nextStart}`} aria-label="Következő hónap" className="flex size-9 items-center justify-center rounded-full">
              <ChevronRight aria-hidden size={18} strokeWidth={2.6} />
            </Link>
          ) : (
            <span className="size-9" />
          )}
        </div>

        <section className="grid grid-cols-2 gap-2.5">
          {tiles.map((t, i) => (
            <div
              key={t.label}
              className={`flex flex-col gap-1 rounded-[22px] p-4 ${
                i === 0 ? "border border-hero-border bg-hero text-hero-ink" : "border border-card-border bg-card"
              }`}
            >
              <span className={`text-xs font-semibold ${i === 0 ? "text-hero-muted" : "text-muted"}`}>{t.label}</span>
              <span className={`font-display text-lg font-semibold tracking-[-0.02em] ${i === 0 ? "text-neon" : ""}`}>{t.value}</span>
              {t.note && <span className="text-[11px] font-bold text-muted">{t.note}</span>}
            </div>
          ))}
        </section>

        {(c.biggestUp || c.biggestDown) && (
          <section className="flex flex-col gap-2 rounded-[28px] border border-card-border bg-card p-[18px] text-sm">
            {c.biggestUp && (
              <p className="flex items-start gap-2">
                <TrendingUp aria-hidden size={18} className="mt-0.5 flex-none text-warn" />
                <span>
                  A legtöbbet {article(c.biggestUp.name)} <b>{c.biggestUp.name}</b> nőtt:{" "}
                  {signed(c.biggestUp.amount - c.biggestUp.previous)} {monthAllative(c.prevLabel.month)} képest.
                </span>
              </p>
            )}
            {c.biggestDown && (
              <p className="flex items-start gap-2">
                <TrendingDown aria-hidden size={18} className="mt-0.5 flex-none text-positive" />
                <span>
                  A legtöbbet {article(c.biggestDown.name)} <b>{c.biggestDown.name}</b> csökkent: {signed(c.biggestDown.amount - c.biggestDown.previous)}.
                </span>
              </p>
            )}
          </section>
        )}

        {c.categories.length > 0 && (
          <section className="flex flex-col gap-3 rounded-[28px] border border-card-border bg-card p-[18px]">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-[17px] font-extrabold">Mire ment a pénz?</h2>
              <span className="flex items-center gap-3 text-[11px] font-bold text-muted">
                <span className="flex items-center gap-1.5">
                  <span className="inline-block h-2.5 w-4 rounded-sm bg-ink" />
                  {monthName}
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="inline-block h-3.5 w-0.5 rounded bg-ink" />
                  {prevName}
                </span>
              </span>
            </div>
            <ul className="flex flex-col gap-3">
              {c.categories.map((x) => (
                <li key={x.key} className="flex flex-col gap-1.5">
                  <span className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="truncate font-extrabold">{x.name}</span>
                    <span className="text-xs font-bold whitespace-nowrap text-muted">
                      <b className="text-ink">{formatNumber(x.amount)}</b> · {prevName.slice(0, 3)}.: {formatNumber(x.previous)}
                    </span>
                  </span>
                  <span className="relative block h-3 rounded-[4px] bg-soft" aria-hidden>
                    <span
                      className="block h-3 rounded-[4px]"
                      style={{ width: `${(x.amount / max) * 100}%`, background: seriesColor(x.colorIdx) }}
                    />
                    {x.previous > 0 && (
                      <span
                        className="absolute -top-1 -bottom-1 w-0.5 rounded bg-ink ring-2 ring-card"
                        style={{ left: `calc(${(x.previous / max) * 100}% - 1px)` }}
                      />
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <Link
          href={`/kiadasok?ho=${c.start}`}
          className="flex h-12 items-center justify-center rounded-[20px] border-[1.5px] border-line text-sm font-extrabold"
        >
          {capitalize(monthName)} tételei
        </Link>
      </main>
    </>
  );
}
