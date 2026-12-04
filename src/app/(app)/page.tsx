import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { SheetButton } from "@/components/sheet";
import { CountUp } from "@/components/CountUp";
import { PageHeader } from "@/components/PageHeader";
import { BrickHouse, HalfGauge, Ring, SmallRing, Sparkline } from "@/components/charts";
import { loadOverview } from "@/lib/overview";
import { requireLedger } from "@/lib/session";
import {
  MONTHS,
  MONTHS_SHORT,
  capitalize,
  formatFt,
  formatNumber,
  formatShortDate,
  monthInessive,
} from "@/lib/format";
import { parseIso } from "@/lib/dates";

const STATUS = {
  ok: "Jól állsz",
  watch: "Figyelj a tempóra",
  over: "Mínuszban vagy",
} as const;

export default async function HomePage() {
  const { ledger } = await requireLedger();
  const o = await loadOverview(ledger.ledger_id, ledger.month_start_day);
  const { month, period } = o;
  const spentPct = month.income > 0 ? month.spentSoFar / month.income : 0;
  const savedPct = month.plannedSaving > 0 ? month.saved / month.plannedSaving : 0;
  const perDay = month.available > 0 ? Math.floor(month.available / month.daysLeft / 100) * 100 : 0;
  const house = o.goals.find((g) => g.kind === "house");
  const otherGoals = o.goals.filter((g) => g !== house).slice(0, 4);
  const change = o.wealth.previous !== null ? o.wealth.total - o.wealth.previous : null;
  const breakdownTotal = o.wealth.breakdown.reduce((s, b) => s + Math.max(b.amount, 0), 0);
  const BAR_COLORS = ["#121212", "#5A6E14", "#FFFFFF", "var(--accent)", "#3D4A12", "#B8D44A"];

  return (
    <>
      <PageHeader
        eyebrow={`${capitalize(MONTHS[period.labelMonth])} · ${period.dayNo}. nap a ${period.length}-ből`}
      />
      <main className="flex flex-col gap-3.5 px-4 pt-2 pb-[110px]">
        {/* Szabadon költhető */}
        <section className="flex flex-col gap-4 rounded-[28px] border border-hero-border bg-hero p-5 text-hero-ink">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[13px] font-semibold text-hero-muted">
              Szabadon költhető {monthInessive(period.labelMonth)}
            </span>
            <span
              className={`rounded-full px-2.5 py-1 text-xs font-bold ${
                month.status === "ok" ? "bg-neon text-neon-ink" : "bg-[#F5B454] text-[#121212]"
              }`}
            >
              {STATUS[month.status]}
            </span>
          </div>
          <SheetButton
            title="Hogyan jön ki?"
            className="flex flex-col items-start gap-0.5 text-left"
            label={
              <>
                <span className="font-display text-4xl font-semibold tracking-[-0.03em]">
                  {month.available < 0 ? "−" : ""}
                  <CountUp value={Math.abs(month.available)} suffix=" Ft" />
                </span>
                <span className="text-[13px] text-hero-muted">
                  {perDay > 0
                    ? `ez napi ~${formatNumber(perDay)} Ft a hónap végéig`
                    : "A hónap hátralévő részére nem maradt keret"}
                  <span className="ml-1.5 inline-flex items-center gap-0.5 font-bold text-neon">
                    Hogyan jön ki? <ChevronRight aria-hidden size={14} strokeWidth={2.8} />
                  </span>
                </span>
              </>
            }
          >
            <Breakdown month={month} days={month.daysLeft} />
          </SheetButton>
          <div className="flex items-center gap-[18px]">
            <svg
              width="116"
              height="116"
              viewBox="0 0 116 116"
              role="img"
              aria-label={`A hónap ${Math.round(month.elapsed * 100)} százaléka telt el, a bevétel ${Math.round(spentPct * 100)} százaléka ment el, a tervezett félretétel ${Math.round(savedPct * 100)} százaléka megvan`}
              className="shrink-0"
            >
              <Ring size={116} r={50} pct={month.elapsed} color="#FFFFFF" track="var(--hero-track)" />
              <Ring size={116} r={38} pct={spentPct} color="var(--accent)" track="var(--hero-track)" />
              <Ring size={116} r={26} pct={savedPct} color="var(--neon)" track="var(--hero-track)" />
            </svg>
            <dl className="flex flex-1 flex-col gap-2.5 text-xs">
              <Legend color="#FFFFFF" label="Eltelt a hónapból" value={`${Math.round(month.elapsed * 100)}%`} />
              <Legend
                color="var(--accent)"
                label="Kiadás"
                value={formatNumber(month.spentSoFar)}
                of={month.income > 0 ? formatNumber(month.income) : undefined}
              />
              <Legend
                color="var(--neon)"
                label="Félretéve"
                value={formatNumber(month.saved)}
                of={month.plannedSaving > 0 ? formatNumber(month.plannedSaving) : undefined}
              />
            </dl>
          </div>
        </section>

        {period.dayNo <= 7 && (
          <Link
            href="/kiadasok/zaras"
            className="flex items-center justify-between gap-3 rounded-[22px] border border-card-border bg-card px-4 py-3.5"
          >
            <span className="flex flex-col gap-0.5">
              <span className="text-sm font-extrabold">Lezárult {MONTHS[(period.labelMonth + 11) % 12]}</span>
              <span className="text-xs text-muted">Nézd meg a havi összefoglalót</span>
            </span>
            <ChevronRight aria-hidden size={18} />
          </Link>
        )}

        {/* Még hátralévő rendszeres tételek */}
        {o.upcoming.length > 0 && (
          <section className="flex flex-col gap-3 rounded-[28px] border border-card-border bg-card p-[18px]">
            <h2 className="text-[17px] font-extrabold">Még jön ebben a hónapban</h2>
            <ul className="flex flex-col gap-2">
              {o.upcoming.slice(0, 5).map((u, i) => (
                <li key={i} className="flex items-center justify-between gap-3 text-sm">
                  <span className="flex flex-col">
                    <span className="font-bold">{u.name}</span>
                    <span className="text-xs text-muted">{formatShortDate(u.occursOn)}</span>
                  </span>
                  <span className={`font-extrabold ${u.kind === "income" ? "text-positive" : ""}`}>
                    {u.kind === "income" ? "+" : "−"}
                    {formatFt(u.amount)}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Keretek */}
        <section className="flex flex-col gap-3.5 rounded-[28px] border border-card-border bg-card p-[18px]">
          <div className="flex items-baseline justify-between">
            <h2 className="text-[17px] font-extrabold">Keretek</h2>
            <Link href="/kiadasok?tipus=keretek" className="text-[13px] font-bold text-muted">
              Mind ›
            </Link>
          </div>
          {o.budgets.length === 0 ? (
            <p className="text-sm text-muted">
              Még nincs havi keret. A Fiókom › Keretek alatt adhatsz meg kategóriánként.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-2.5">
              {o.budgets.slice(0, 4).map((b, i) => (
                <div
                  key={b.categoryId}
                  className={`flex flex-col gap-2 rounded-[20px] p-3.5 ${i === 0 ? "bg-accent-soft" : "bg-soft"}`}
                >
                  <SmallRing
                    pct={b.pct}
                    color={i === 0 ? "var(--accent)" : b.pct >= 1 ? "var(--danger)" : "var(--ink)"}
                    track={i === 0 ? "color-mix(in srgb, var(--accent) 25%, transparent)" : "var(--line)"}
                    label={`${b.name}: ${Math.round(b.pct * 100)} százalék`}
                  />
                  <span className="text-[15px] font-extrabold">{b.name}</span>
                  <span className="text-xs text-muted">
                    {formatNumber(b.spent)} / {formatFt(b.amount)}
                  </span>
                  {b.note && (
                    <span
                      className={`text-[11px] font-bold ${b.parentName && b.note.startsWith("Az") ? "text-muted" : "text-warn"}`}
                    >
                      {b.note}
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Vagyon */}
        <Link
          href="/vagyon"
          className="flex flex-col gap-2.5 rounded-[28px] bg-neon p-[18px] text-[#121212]"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[17px] font-extrabold">Vagyon</h2>
            {change !== null && o.wealth.previous ? (
              <span className="rounded-full bg-[#121212] px-2.5 py-1 text-xs font-extrabold text-neon">
                {change >= 0 ? "+" : "−"}
                {formatFt(Math.abs(change))} · {change >= 0 ? "+" : "−"}
                {Math.abs((change / o.wealth.previous) * 100).toLocaleString("hu-HU", { maximumFractionDigits: 1 })}%
              </span>
            ) : null}
          </div>
          <span className="font-display text-[30px] font-semibold tracking-[-0.03em]">{formatFt(o.wealth.total)}</span>
          {o.wealth.snapshots.length > 0 && (
            <>
              <Sparkline
                values={[...o.wealth.snapshots.map((s) => s.total), o.wealth.total]}
                label="A vagyon alakulása az elmúlt hónapokban"
              />
              <div className="flex justify-between text-[11px] font-bold text-[#3D4A12]">
                {o.wealth.snapshots.map((s) => (
                  <span key={s.month}>{MONTHS_SHORT[parseIso(s.month).m - 1]}</span>
                ))}
                <span>{MONTHS_SHORT[period.labelMonth]}</span>
              </div>
            </>
          )}
          {breakdownTotal > 0 && (
            <>
              <div className="mt-1 flex h-2.5 overflow-hidden rounded-[5px]" aria-hidden>
                {o.wealth.breakdown.map((b, i) => (
                  <div
                    key={b.label}
                    style={{
                      width: `${(Math.max(b.amount, 0) / breakdownTotal) * 100}%`,
                      background: BAR_COLORS[i % BAR_COLORS.length],
                    }}
                  />
                ))}
              </div>
              <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs font-semibold">
                {o.wealth.breakdown.map((b) => (
                  <span key={b.label}>
                    {b.label} · {formatNumber(b.amount)}
                  </span>
                ))}
              </div>
            </>
          )}
        </Link>

        {/* Célok */}
        <section className="flex flex-col gap-3.5 rounded-[28px] border border-card-border bg-card p-[18px]">
          <div className="flex items-baseline justify-between">
            <h2 className="text-[17px] font-extrabold">Célok</h2>
            <Link href="/megtakaritasok" className="text-[13px] font-bold text-muted">
              Mind ›
            </Link>
          </div>
          {o.goals.length === 0 && (
            <p className="text-sm text-muted">Még nincs célod. A Megtakarítások alatt vehetsz fel.</p>
          )}
          {house && (
            <Link href="/megtakaritasok" className="flex flex-col gap-3 rounded-[22px] bg-accent-soft p-4">
              <div className="flex items-end gap-3.5">
                <BrickHouse pct={house.pct} label={`${house.name}: ${Math.round(house.pct * 100)} százalék`} />
                <div className="flex flex-1 flex-col gap-1 pb-1.5">
                  <span className="text-[15px] font-extrabold">{house.name}</span>
                  <span className="font-display text-[32px] font-semibold tracking-[-0.03em]">
                    {Math.round(house.pct * 100)}%
                  </span>
                </div>
              </div>
              <div className="h-2 rounded bg-accent-track">
                <div className="h-2 rounded bg-accent" style={{ width: `${house.pct * 100}%` }} />
              </div>
              <div className="flex justify-between text-xs font-semibold">
                <span>
                  {formatNumber(house.balance)} / {house.target ? formatFt(house.target) : "–"}
                </span>
                {house.deadline && (
                  <span className="text-warn">
                    {parseIso(house.deadline).y} {MONTHS_SHORT[parseIso(house.deadline).m - 1]}
                  </span>
                )}
              </div>
            </Link>
          )}
          {otherGoals.length > 0 && (
            <div className="grid grid-cols-2 gap-2.5">
              {otherGoals.map((g, i) => (
                <div key={g.id} className="flex flex-col items-center gap-1 rounded-[20px] bg-soft px-2.5 py-3.5">
                  <HalfGauge
                    pct={g.pct}
                    color={i % 2 === 0 ? "var(--ink)" : "var(--olive)"}
                    label={`${g.name}: ${Math.round(g.pct * 100)} százalék`}
                  />
                  <span className="text-sm font-extrabold">{g.name}</span>
                  <span className="text-[11px] text-muted">
                    {formatNumber(g.balance)}
                    {g.target ? ` / ${formatNumber(g.target)}` : ""}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </>
  );
}

function Legend({ color, label, value, of }: { color: string; label: string; value: string; of?: string }) {
  return (
    <div className="flex flex-col gap-px">
      <dt className="text-hero-muted">
        <span className="mr-1.5 inline-block size-2 rounded-full" style={{ background: color }} />
        {label}
      </dt>
      <dd className="pl-3.5 text-sm font-extrabold">
        {value}
        {of && <span className="font-semibold text-hero-muted"> / {of}</span>}
      </dd>
    </div>
  );
}

type Month = Awaited<ReturnType<typeof loadOverview>>["month"];

/** A „szabadon költhető” levezetése soronként. */
function Breakdown({ month, days }: { month: Month; days: number }) {
  const rows: { label: string; hint?: string; amount: number; sign: "+" | "−" | "" }[] = [
    ...month.accounts.map((a) => ({ label: a.name, hint: "mostani egyenleg", amount: a.balance, sign: "" as const })),
    { label: "Még beérkezik", hint: "rendszeres bevétel a hónap hátralévő részében", amount: month.upcomingIncome, sign: "+" },
    { label: "Még levonódik", hint: "rendszeres kiadások a hónap hátralévő részében", amount: month.upcomingRecurring, sign: "−" },
    {
      label: "Még félreteendő",
      hint:
        month.plannedSaving > 0
          ? `a célok havi tervéből (${formatNumber(month.plannedSaving)} Ft) még be nem tett rész`
          : "nincs havi félretételi terv",
      amount: month.savingStillPlanned,
      sign: "−",
    },
  ];
  return (
    <div className="flex flex-col pb-2">
      {rows.map((r) => (
        <div key={r.label} className="flex items-start justify-between gap-3 border-t border-line py-3 first:border-t-0">
          <span className="flex flex-col gap-0.5">
            <span className="text-sm font-extrabold">{r.label}</span>
            {r.hint && <span className="text-xs text-muted">{r.hint}</span>}
          </span>
          <span className="text-sm font-extrabold whitespace-nowrap">
            {r.amount === 0 ? "" : r.sign}
            {r.amount < 0 ? "−" : ""}
            {formatFt(Math.abs(r.amount))}
          </span>
        </div>
      ))}
      <div className="mt-1 flex items-center justify-between gap-3 rounded-2xl bg-hero px-4 py-3.5 text-hero-ink">
        <span className="text-sm font-extrabold">= Szabadon költhető</span>
        <span className="font-display text-lg font-semibold">
          {month.available < 0 ? "−" : ""}
          {formatFt(Math.abs(month.available))}
        </span>
      </div>
      <p className="pt-3 text-xs leading-relaxed text-muted">
        Ennyit költhetsz még a hónap végéig ({days} nap) úgy, hogy a rendszeres kiadásaidra és a tervezett
        félretételre is jusson. Ha valamelyik egyenleg nem stimmel, a Vagyon › Egyeztetéssel javíthatod.
      </p>
    </div>
  );
}
