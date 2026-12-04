import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, CreditCard, Wallet } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { requireLedger } from "@/lib/session";
import { loadWealth, type WealthRange } from "@/lib/wealth";
import { formatFt, formatNumber, formatShortDate } from "@/lib/format";
import { ReconcileButton } from "./Reconcile";
import { WealthChart } from "./WealthChart";
import { CountUp } from "@/components/CountUp";
import { TransferForm } from "./Transfer";
import { SheetButton } from "@/components/sheet";
import { ArrowLeftRight } from "lucide-react";

export const metadata: Metadata = { title: "Vagyon · Garas" };

const RANGES: { key: WealthRange; label: string }[] = [
  { key: "6", label: "Fél év" },
  { key: "12", label: "1 év" },
  { key: "mind", label: "Mind" },
];
const GOAL_COLORS = ["var(--accent)", "var(--ink)", "#9BC51E", "#FF5C8A", "#3D7BFF", "#F5B454"];

function sign(n: number) {
  return n >= 0 ? "+" : "−";
}

export default async function WealthPage({ searchParams }: { searchParams: Promise<{ idoszak?: string }> }) {
  const { idoszak } = await searchParams;
  const range: WealthRange = idoszak === "12" || idoszak === "mind" ? idoszak : "6";
  const { ledger } = await requireLedger();
  const w = await loadWealth(ledger.ledger_id, ledger.month_start_day, range);
  const freePct = w.total > 0 ? Math.max(w.free, 0) / (Math.max(w.free, 0) + w.saved) : 0;
  const goalRows = [
    ...w.goals.map((g, i) => ({ key: g.id, name: g.name, amount: g.balance, color: GOAL_COLORS[i % GOAL_COLORS.length] })),
    ...(w.generalSaved > 0 ? [{ key: "altalanos", name: "Nincs célja", amount: w.generalSaved, color: "#8C8C84" }] : []),
  ].sort((a, b) => b.amount - a.amount);
  const rangeLabel = range === "6" ? "fél év" : range === "12" ? "egy év" : `${w.rangeMonths} hónap`;

  return (
    <>
      <PageHeader title="Vagyon" />
      <main className="flex flex-col gap-3.5 px-4 pt-1 pb-[110px]">
        {/* Teljes vagyon */}
        <section className="flex flex-col gap-3 rounded-[28px] bg-neon px-[18px] pt-5 pb-4 text-[#121212]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[13px] font-bold text-[#3D4A12]">Teljes vagyon</span>
            {w.change !== null && w.change !== 0 && (
              <span className="rounded-full bg-[#121212] px-2.5 py-1 text-xs font-extrabold text-neon">
                {sign(w.change)}
                {formatFt(Math.abs(w.change))}
                {w.changePct !== null &&
                  ` · ${sign(w.change)}${Math.abs(w.changePct * 100).toLocaleString("hu-HU", { maximumFractionDigits: 1 })}%`}
              </span>
            )}
          </div>
          <span className="font-display text-[38px] leading-none font-semibold tracking-[-0.03em]">
            {w.total < 0 ? "−" : ""}
            <CountUp value={Math.abs(w.total)} suffix=" Ft" />
          </span>
          {w.rangeChange !== null && (
            <span className="text-xs font-bold text-[#3D4A12]">
              {rangeLabel} alatt {sign(w.rangeChange)}
              {formatFt(Math.abs(w.rangeChange))}
            </span>
          )}
          <nav aria-label="Időszak" className="flex gap-1 self-start rounded-full bg-[#121212]/[0.08] p-[3px]">
            {RANGES.map((r) => (
              <Link
                key={r.key}
                href={r.key === "6" ? "/vagyon" : `/vagyon?idoszak=${r.key}`}
                aria-current={range === r.key ? "page" : undefined}
                replace
                scroll={false}
                className={`flex h-[30px] items-center rounded-full px-3 text-xs font-extrabold ${
                  range === r.key ? "bg-[#121212] text-neon" : "text-[#3D4A12]"
                }`}
              >
                {r.label}
              </Link>
            ))}
          </nav>
          {w.points.length >= 2 ? (
            <WealthChart points={w.points} />
          ) : (
            <p className="text-xs font-semibold text-[#3D4A12]">
              A görbe a hónapok múlásával rajzolódik ki: minden hónap végi állapot egy pont lesz rajta.
            </p>
          )}
        </section>

        {/* Megoszlás */}
        <section className="flex flex-col gap-3.5 rounded-[28px] border border-card-border bg-card p-[18px]">
          <h2 className="text-[17px] font-extrabold">Miből áll?</h2>
          <div className="flex h-4 gap-[3px]" aria-hidden>
            <div className="rounded-[5px] bg-ink" style={{ width: `${freePct * 100}%` }} />
            <div className="flex-1 rounded-[5px] bg-accent" />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div className="flex flex-col gap-0.5 rounded-[18px] bg-soft p-3">
              <span className="text-xs font-bold text-muted">
                <span className="mr-1.5 inline-block size-2 rounded-full bg-ink" />
                Szabadon költhető
              </span>
              <span className="text-[17px] font-extrabold">
                {w.free < 0 ? "−" : ""}
                {formatNumber(Math.abs(w.free))}
              </span>
              <span className="text-[11px] text-muted">{Math.round(freePct * 100)}%</span>
            </div>
            <div className="flex flex-col gap-0.5 rounded-[18px] bg-accent-soft p-3">
              <span className="text-xs font-bold text-muted">
                <span className="mr-1.5 inline-block size-2 rounded-full bg-accent" />
                Félretett
              </span>
              <span className="text-[17px] font-extrabold">{formatNumber(w.saved)}</span>
              <span className="text-[11px] text-muted">{Math.round((1 - freePct) * 100)}% · Megtakarítások</span>
            </div>
          </div>
        </section>

        {/* Számlák */}
        <section className="flex flex-col gap-1 rounded-[28px] border border-card-border bg-card p-[18px]">
          <h2 className="pb-1.5 text-[17px] font-extrabold">Szabadon költhető</h2>
          <ul>
            {w.accounts.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center gap-3 border-t border-line py-2.5 first:border-t-0">
                <span
                  className={`flex size-[42px] flex-none items-center justify-center rounded-[14px] ${
                    a.kind === "checking" ? "bg-hero text-neon" : "bg-soft"
                  }`}
                >
                  {a.kind === "checking" ? <CreditCard aria-hidden size={20} /> : <Wallet aria-hidden size={20} />}
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-px">
                  <span className="truncate text-sm font-extrabold">{a.name}</span>
                  <span className="truncate text-xs text-muted">
                    {a.reconciledOn ? `egyeztetve: ${formatShortDate(a.reconciledOn)}` : a.kind === "cash" ? "készpénz" : "még nincs egyeztetve"}
                  </span>
                </span>
                <span className="flex flex-col items-end gap-1">
                  <span className={`text-sm font-extrabold ${a.balance < 0 ? "text-danger" : ""}`}>
                    {a.balance < 0 ? "−" : ""}
                    {formatNumber(Math.abs(a.balance))}
                  </span>
                  <ReconcileButton accountId={a.id} name={a.name} />
                </span>
              </li>
            ))}
          </ul>
          {w.accounts.length > 1 && (
            <SheetButton
              title="Átvezetés"
              className="mt-1 flex h-11 items-center justify-center gap-2 rounded-full border-[1.5px] border-line text-[13px] font-extrabold"
              label={
                <>
                  <ArrowLeftRight aria-hidden size={16} /> Átvezetés (pl. készpénzfelvétel)
                </>
              }
            >
              <TransferForm
                accounts={w.accounts.map((a) => ({ value: a.id, label: a.name, kind: a.kind }))}
                today={w.today}
                recent={w.recentTransfers}
              />
            </SheetButton>
          )}
          <p className="pt-1 text-xs text-muted">
            Ha az app mást mutat, mint a bankod (pl. kimaradt egy tétel, vagy most indulsz), az Egyeztetéssel beírhatod a
            valós összeget.
          </p>
        </section>

        {/* Célok szerint */}
        {goalRows.length > 0 && (
          <Link href="/megtakaritasok" className="flex flex-col gap-3 rounded-[28px] border border-card-border bg-card p-[18px]">
            <span className="flex items-center justify-between">
              <span className="text-[17px] font-extrabold">Félretett, célok szerint</span>
              <ChevronRight aria-hidden size={20} strokeWidth={2.6} />
            </span>
            <span className="flex flex-col gap-2 text-[13px]">
              {goalRows.map((g) => (
                <span key={g.key} className="flex flex-col gap-2">
                  <span className="flex justify-between gap-2">
                    <span className="truncate font-bold">{g.name}</span>
                    <span className="font-extrabold">{formatNumber(g.amount)}</span>
                  </span>
                  <span className="block h-1.5 rounded-[3px] bg-soft">
                    <span
                      className="block h-1.5 rounded-[3px]"
                      style={{ width: `${(g.amount / Math.max(w.saved, 1)) * 100}%`, background: g.color }}
                    />
                  </span>
                </span>
              ))}
            </span>
          </Link>
        )}
      </main>
    </>
  );
}
