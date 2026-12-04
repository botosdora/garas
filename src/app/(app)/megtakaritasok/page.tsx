import type { Metadata } from "next";
import Link from "next/link";
import { ArrowDown, ArrowLeftRight, ArrowUp, ChevronRight, Banknote, Landmark, Lock, PiggyBank } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { CountUp } from "@/components/CountUp";
import { BrickHouse, HalfGauge } from "@/components/charts";
import { requireLedger } from "@/lib/session";
import { ASSET_KIND_LABEL, loadSavings, monthLabel } from "@/lib/savings";
import { MONTHS_SHORT, formatFt, formatNumber, formatShortDate, monthInessive } from "@/lib/format";

export const metadata: Metadata = { title: "Megtakarítások · Garas" };

const BAR = ["var(--accent)", "#FFFFFF", "var(--neon)", "#FF5C8A", "#3D7BFF", "#F5B454"];
const ASSET_ICON = { government_bond: Landmark, deposit: Lock, cash: Banknote, other: PiggyBank } as const;

/** 5 200 000 → "5,2 millió" */
function millions(n: number) {
  if (n < 1_000_000) return formatNumber(n);
  return `${(n / 1_000_000).toLocaleString("hu-HU", { maximumFractionDigits: 1 })} millió`;
}

export default async function SavingsPage() {
  const { ledger } = await requireLedger();
  const s = await loadSavings(ledger.ledger_id, ledger.month_start_day);
  const house = s.goals.find((g) => g.kind === "house");
  const others = s.goals.filter((g) => g !== house);
  const parts = [
    ...s.goals.filter((g) => g.balance > 0).map((g, i) => ({ label: g.name, amount: g.balance, color: BAR[i % BAR.length] })),
    ...(s.general > 0 ? [{ label: "Nincs célja", amount: s.general, color: "#4A4A46" }] : []),
  ];

  return (
    <>
      <PageHeader title="Megtakarítások" />
      <main className="flex flex-col gap-3.5 px-4 pt-1 pb-[110px]">
        {/* Összesen */}
        <section className="flex flex-col gap-3.5 rounded-[28px] border border-hero-border bg-hero p-5 text-hero-ink">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[13px] font-semibold text-hero-muted">Összes félretett pénz</span>
            {s.monthNet !== 0 && (
              <span className="rounded-full bg-neon px-2.5 py-1 text-xs font-extrabold text-neon-ink">
                {s.monthNet > 0 ? "+" : "−"}
                {formatFt(Math.abs(s.monthNet))} {monthInessive(s.period.labelMonth)}
              </span>
            )}
          </div>
          <span className="font-display text-4xl font-semibold tracking-[-0.03em]">
            <CountUp value={s.total} suffix=" Ft" />
          </span>
          {parts.length > 0 && (
            <>
              <div className="flex h-3.5 gap-[3px]" aria-hidden>
                {parts.map((p) => (
                  <div key={p.label} className="rounded" style={{ width: `${(p.amount / s.total) * 100}%`, background: p.color }} />
                ))}
              </div>
              <div className="grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
                {parts.map((p) => (
                  <span key={p.label} className="truncate text-hero-muted">
                    <span className="mr-1.5 inline-block size-2 rounded-full" style={{ background: p.color }} />
                    {p.label} <b className="text-hero-ink">{formatNumber(p.amount)}</b>
                  </span>
                ))}
              </div>
            </>
          )}
        </section>

        {/* Célok */}
        <section className="flex flex-col gap-3 rounded-[28px] border border-card-border bg-card p-[18px]">
          <div className="flex items-center justify-between">
            <h2 className="text-[17px] font-extrabold">Célok</h2>
            <Link href="/megtakaritasok/cel/uj" className="flex h-8 items-center rounded-full bg-soft px-3 text-xs font-extrabold">
              + Új cél
            </Link>
          </div>
          {s.goals.length === 0 && (
            <p className="text-sm text-muted">
              Még nincs célod. Vehetsz fel egyszerű célt (pl. vésztartalék, nyaralás) vagy a részletes ház célt.
            </p>
          )}
          {house && (
            <Link href={`/megtakaritasok/cel/${house.id}`} className="flex items-center gap-3.5 rounded-[22px] bg-accent-soft p-3.5">
              <span className="w-[84px] shrink-0">
                <BrickHouse pct={house.pct} label={`${house.name}: ${Math.round(house.pct * 100)} százalék`} width={84} />
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-[15px] font-extrabold">{house.name}</span>
                  <span className="font-display text-xl font-semibold">{Math.round(house.pct * 100)}%</span>
                </span>
                <span className="h-2 rounded bg-accent-track">
                  <span className="block h-2 rounded bg-accent" style={{ width: `${house.pct * 100}%` }} />
                </span>
                <span className="truncate text-xs text-muted">
                  {millions(house.balance)} / {house.target ? millions(house.target) : "–"}
                  {house.planDate ? ` · terv szerint ${monthLabel(house.planDate)}` : ""}
                </span>
              </span>
              <ChevronRight aria-hidden size={20} strokeWidth={2.6} />
            </Link>
          )}
          {others.length > 0 && (
            <div className="grid grid-cols-2 gap-2.5">
              {others.map((g, i) => (
                <Link
                  key={g.id}
                  href={`/megtakaritasok/cel/${g.id}`}
                  className="flex flex-col items-center gap-1 rounded-[20px] bg-soft px-2.5 py-3.5 text-center"
                >
                  <HalfGauge
                    pct={g.pct}
                    color={i % 2 === 0 ? "var(--ink)" : "var(--olive)"}
                    label={`${g.name}: ${Math.round(g.pct * 100)} százalék`}
                  />
                  <span className="text-sm font-extrabold">{g.name}</span>
                  <span className="text-[11px] text-muted">
                    {formatNumber(g.balance)}
                    {g.target ? ` / ${formatNumber(g.target)}` : ""}
                    {g.deadline ? ` · ${monthLabel(g.deadline)}` : ""}
                  </span>
                </Link>
              ))}
            </div>
          )}
          {s.general > 0 && s.goals.length > 0 && (
            <div className="flex items-center gap-3 rounded-[18px] border-[1.5px] border-dashed border-line px-3.5 py-3">
              <span className="flex flex-1 flex-col gap-0.5">
                <span className="text-sm font-extrabold">{formatFt(s.general)} nincs célhoz rendelve</span>
                <span className="text-xs text-muted">Általános megtakarítás</span>
              </span>
              <Link
                href="/megtakaritasok/atcsoportositas"
                className="flex h-9 items-center rounded-full bg-hero px-3 text-xs font-extrabold text-neon"
              >
                Szétosztom
              </Link>
            </div>
          )}
          {s.goals.length > 1 && (
            <Link href="/megtakaritasok/atcsoportositas" className="self-start text-xs font-bold text-muted">
              Átcsoportosítás célok között ›
            </Link>
          )}
        </section>

        {/* Eszközök */}
        <section className="flex flex-col gap-1 rounded-[28px] border border-card-border bg-card p-[18px]">
          <div className="flex items-center justify-between pb-1.5">
            <h2 className="text-[17px] font-extrabold">Hol van a pénz?</h2>
            <Link href="/megtakaritasok/eszkoz/uj" className="flex h-8 items-center rounded-full bg-soft px-3 text-xs font-extrabold">
              + Új
            </Link>
          </div>
          {s.assets.length === 0 ? (
            <p className="text-sm text-muted">
              Vedd fel, hol tartod a megtakarításaidat (pl. állampapír, bankbetét), a mostani összeggel együtt.
            </p>
          ) : (
            <ul>
              {s.assets.map((a) => {
                const Icon = ASSET_ICON[a.kind as keyof typeof ASSET_ICON] ?? PiggyBank;
                const neon = a.kind === "deposit" || a.kind === "cash";
                return (
                  <li key={a.id} className="border-t border-line first:border-t-0">
                    <Link href={`/megtakaritasok/eszkoz/${a.id}`} className="flex items-center gap-3 py-2.5">
                      <span
                        className={`flex size-[42px] flex-none items-center justify-center rounded-[14px] ${
                          neon ? "bg-neon text-neon-ink" : "bg-hero text-neon"
                        }`}
                      >
                        <Icon aria-hidden size={20} strokeWidth={2} />
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col gap-px">
                        <span className="truncate text-sm font-extrabold">{a.name}</span>
                        <span className="truncate text-xs text-muted">
                          {ASSET_KIND_LABEL[a.kind] ?? "Egyéb"}
                          {a.maturity ? ` · lejár ${maturityLabel(a.maturity)}` : ""}
                        </span>
                      </span>
                      <span className="text-sm font-extrabold whitespace-nowrap">{formatNumber(a.balance)}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Napló */}
        {s.log.length > 0 && (
          <section className="flex flex-col gap-1 rounded-[28px] border border-card-border bg-card p-[18px]">
            <h2 className="pb-1.5 text-[17px] font-extrabold">Napló</h2>
            <ul>
              {s.log.map((t) => {
                const row = <LogRow t={t} />;
                return (
                  <li key={t.id} className="border-t border-line first:border-t-0">
                    {t.kind === "saving" && !t.opening ? (
                      <Link href={`/rogzites?id=${t.id}&vissza=${encodeURIComponent("/megtakaritasok")}`}>{row}</Link>
                    ) : (
                      row
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </main>
    </>
  );
}

function maturityLabel(iso: string) {
  const [y, m] = iso.split("-").map(Number);
  return `${y}. ${MONTHS_SHORT[m - 1]}`;
}

type Log = Awaited<ReturnType<typeof loadSavings>>["log"][number];

function LogRow({ t }: { t: Log }) {
  const goal = t.goal ?? "Általános";
  let icon, title, meta, amount, amountCls;
  if (t.kind === "saving") {
    icon = <span className="flex size-9 flex-none items-center justify-center rounded-full bg-neon text-neon-ink"><ArrowDown aria-hidden size={16} strokeWidth={2.6} /></span>;
    title = `${t.opening ? "Kezdő egyenleg" : "Félretétel"} → ${t.asset ?? "?"}`;
    meta = `${formatShortDate(t.date)} · ${goal}`;
    amount = `+${formatNumber(t.amount)}`;
    amountCls = "text-positive";
  } else if (t.kind === "withdrawal") {
    const gain = t.amount - (t.principal ?? t.amount);
    icon = <span className="flex size-9 flex-none items-center justify-center rounded-full bg-hero text-neon"><ArrowUp aria-hidden size={16} strokeWidth={2.6} /></span>;
    title = `Kivétel ← ${t.asset ?? "?"}`;
    meta = `${formatShortDate(t.date)} · ${goal}${gain > 0 ? ` · hozam +${formatNumber(gain)}` : ""}`;
    amount = `−${formatNumber(t.principal ?? t.amount)}`;
    amountCls = "";
  } else {
    icon = <span className="flex size-9 flex-none items-center justify-center rounded-full bg-soft"><ArrowLeftRight aria-hidden size={16} strokeWidth={2.2} /></span>;
    title = "Átcsoportosítás";
    meta = `${formatShortDate(t.date)} · ${t.goal ?? "Általános"} → ${t.toGoal ?? "Általános"}`;
    amount = formatNumber(t.amount);
    amountCls = "text-muted";
  }
  return (
    <div className="flex items-center gap-3 py-2.5">
      {icon}
      <span className="flex min-w-0 flex-1 flex-col gap-px">
        <span className="truncate text-sm font-extrabold">{title}</span>
        <span className="truncate text-xs text-muted">{meta}</span>
      </span>
      <span className={`text-sm font-extrabold whitespace-nowrap ${amountCls}`}>{amount}</span>
    </div>
  );
}
