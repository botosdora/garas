"use client";

import { useState, useTransition } from "react";
import { Pencil } from "lucide-react";
import { ActionForm, Chips, Label, MoneyInput, Submit, TextInput } from "@/components/forms";
import { formatFt, formatNumber } from "@/lib/format";
import { addSuggestedCosts, deleteHouseCost, saveHouseCost, saveLoanChoice, updateHouse } from "../../actions";

type House = { price: number; downPct: number; downPayment: number; costsTotal: number };
type Cost = { id: string; label: string; calc: "fixed" | "percent_of_price"; ratePct: number | null; amount: number };

// Súgó a javasolt tételekhez (2026-os állapot; a szabályok változhatnak).
const HELP: Record<string, string> = {
  illeték:
    "Ingatlanvásárláskor vagyonszerzési illetéket kell fizetni, főszabályként a vételár 4%-át. 35 év alatt, első lakásnál, illetve új építésű lakásnál bizonyos értékhatárig kedvezmény járhat. A pontos feltételeket a NAV tájékoztatójában érdemes megnézni.",
  ügyvéd:
    "Az adásvételi szerződést ügyvéd készíti és jegyzi ellen. A díja általában a vételár 0,5–1%-a (plusz ÁFA lehet); érdemes előre árajánlatot kérni.",
  értékbecslés: "Hitelfelvételnél a bank értékbecslést kér az ingatlanról. Általában 50–80 ezer Ft, a banktól függ.",
  "földhivatali díj": "A tulajdonjog bejegyzésének díja a földhivatalnál: 6 600 Ft.",
  költözés: "Költöztető cég vagy furgonbérlés, dobozok. Saját becslés.",
  "felújítás, bútor": "Festés, kisebb javítások, alap bútorok, gépek. Érdemes inkább bővebben számolni.",
};

const card = "flex flex-col gap-3 rounded-[28px] border border-card-border bg-card p-[18px]";

export function HouseSettings({ goalId, house }: { goalId: string; house: House }) {
  const [editing, setEditing] = useState(false);
  const total = house.downPayment + house.costsTotal || 1;
  return (
    <section className={card}>
      <div className="flex items-center justify-between">
        <h2 className="text-[17px] font-extrabold">Miből áll a cél?</h2>
        <button
          type="button"
          onClick={() => setEditing(!editing)}
          aria-expanded={editing}
          className="flex h-8 items-center rounded-full bg-soft px-3 text-xs font-extrabold"
        >
          {editing ? "Mégse" : "Szerkesztés"}
        </button>
      </div>
      {editing ? (
        <ActionForm action={updateHouse} className="flex flex-col gap-3">
          <input type="hidden" name="goal_id" value={goalId} />
          <Label text="Várható vételár">
            <MoneyInput name="price" defaultValue={house.price} required />
          </Label>
          <Label text="Önerő aránya">
            <MoneyInput name="down_pct" defaultValue={house.downPct} suffix="%" required />
          </Label>
          <Submit variant="ghost">Mentés</Submit>
        </ActionForm>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2.5">
            <div className="flex flex-col gap-0.5 rounded-2xl bg-soft p-3">
              <span className="text-xs text-muted">Vételár</span>
              <span className="text-base font-extrabold">{formatNumber(house.price)}</span>
            </div>
            <div className="flex flex-col gap-0.5 rounded-2xl bg-soft p-3">
              <span className="text-xs text-muted">Önerő aránya</span>
              <span className="text-base font-extrabold">{house.downPct.toLocaleString("hu-HU")}%</span>
            </div>
          </div>
          <div className="flex h-3 gap-[3px]" aria-hidden>
            <div className="rounded bg-ink" style={{ width: `${(house.downPayment / total) * 100}%` }} />
            <div className="flex-1 rounded bg-accent" />
          </div>
          <div className="flex justify-between gap-2 text-xs font-bold">
            <span>
              <span className="mr-1.5 inline-block size-2 rounded-full bg-ink" />
              Önerő {formatNumber(house.downPayment)}
            </span>
            <span>
              <span className="mr-1.5 inline-block size-2 rounded-full bg-accent" />
              Járulékos {formatNumber(house.costsTotal)}
            </span>
          </div>
        </>
      )}
    </section>
  );
}

export function HouseCosts({ goalId, costs, total, price }: { goalId: string; costs: Cost[]; total: number; price: number }) {
  const [open, setOpen] = useState<string | null>(null);
  const [edit, setEdit] = useState<string | null>(null);
  return (
    <section className={`${card} gap-0.5`}>
      <div className="flex items-baseline justify-between pb-2">
        <h2 className="text-[17px] font-extrabold">Járulékos költségek</h2>
        <span className="text-sm font-extrabold">{formatNumber(total)}</span>
      </div>
      {costs.map((c) => {
        const help = HELP[c.label.toLowerCase()];
        return (
          <div key={c.id} className="flex flex-col gap-2 border-t border-line py-2.5">
            <div className="flex items-center gap-2">
              <span className="flex-1 text-sm font-bold">
                {c.label}
                {c.calc === "percent_of_price" && (
                  <span className="font-semibold text-muted"> · {Number(c.ratePct).toLocaleString("hu-HU")}%</span>
                )}
              </span>
              <span className="text-sm font-extrabold">{formatNumber(c.amount)}</span>
              {help && (
                <button
                  type="button"
                  onClick={() => setOpen(open === c.id ? null : c.id)}
                  aria-label={`${c.label}: súgó`}
                  aria-expanded={open === c.id}
                  className={`flex size-7 flex-none items-center justify-center rounded-full border-[1.5px] text-[13px] font-extrabold italic ${
                    open === c.id ? "border-hero bg-hero text-neon" : "border-line text-muted"
                  }`}
                >
                  i
                </button>
              )}
              <button
                type="button"
                onClick={() => setEdit(edit === c.id ? null : c.id)}
                aria-label={`${c.label} szerkesztése`}
                className="flex size-7 flex-none items-center justify-center rounded-full text-muted"
              >
                <Pencil aria-hidden size={15} />
              </button>
            </div>
            {open === c.id && help && (
              <p className="rounded-[14px] bg-soft px-3 py-2.5 text-xs leading-relaxed text-muted">{help}</p>
            )}
            {edit === c.id && <CostForm goalId={goalId} cost={c} price={price} onDone={() => setEdit(null)} />}
          </div>
        );
      })}
      {edit === "uj" && (
        <div className="border-t border-line py-2.5">
          <CostForm goalId={goalId} price={price} onDone={() => setEdit(null)} />
        </div>
      )}
      <div className="flex gap-2 pt-2.5">
        <button
          type="button"
          onClick={() => setEdit(edit === "uj" ? null : "uj")}
          className="h-10 flex-1 rounded-full border-[1.5px] border-line text-xs font-extrabold"
        >
          + Tétel
        </button>
        <ActionForm action={addSuggestedCosts} className="flex flex-1">
          <input type="hidden" name="goal_id" value={goalId} />
          <SmallSubmit>Javasolt lista</SmallSubmit>
        </ActionForm>
      </div>
    </section>
  );
}

function SmallSubmit({ children }: { children: React.ReactNode }) {
  return (
    <button type="submit" className="h-10 flex-1 rounded-full border-[1.5px] border-line text-xs font-extrabold">
      {children}
    </button>
  );
}

function CostForm({ goalId, cost, price, onDone }: { goalId: string; cost?: Cost; price: number; onDone: () => void }) {
  const [calc, setCalc] = useState<string>(cost?.calc ?? "fixed");
  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-soft p-3">
      <ActionForm action={saveHouseCost} className="flex flex-col gap-3">
        <input type="hidden" name="goal_id" value={goalId} />
        {cost && <input type="hidden" name="id" value={cost.id} />}
        <Label text="Megnevezés">
          <TextInput name="label" defaultValue={cost?.label} required placeholder="pl. Bankköltség" />
        </Label>
        <Chips
          name="calc"
          defaultValue={calc}
          onChange={setCalc}
          options={[
            { value: "fixed", label: "Fix összeg" },
            { value: "percent_of_price", label: "A vételár %-a" },
          ]}
        />
        {calc === "fixed" ? (
          <Label text="Összeg">
            <MoneyInput name="amount" defaultValue={cost?.calc === "fixed" ? cost.amount : null} />
          </Label>
        ) : (
          <Label text="Százalék" hint={`A ${formatFt(price)} vételárból számolva.`}>
            <TextInput name="rate" defaultValue={cost?.ratePct ?? ""} placeholder="pl. 4" />
          </Label>
        )}
        <div className="flex gap-2">
          <button type="button" onClick={onDone} className="h-12 flex-1 rounded-[20px] text-sm font-extrabold text-muted">
            Mégse
          </button>
          <div className="flex flex-1 flex-col">
            <Submit variant="ghost">Mentés</Submit>
          </div>
        </div>
      </ActionForm>
      {cost && (
        <ActionForm action={deleteHouseCost}>
          <input type="hidden" name="goal_id" value={goalId} />
          <input type="hidden" name="id" value={cost.id} />
          <button type="submit" className="text-xs font-bold text-danger">
            Tétel törlése
          </button>
        </ActionForm>
      )}
    </div>
  );
}

const YEARS = [15, 20, 25, 30];
const RATES = [5.5, 6.5, 7.5, 8.5];

/** Annuitásos törlesztő (a bankokkal azonos képlet). */
function monthlyPayment(principal: number, yearlyRate: number, years: number) {
  const n = years * 12;
  const i = yearlyRate / 100 / 12;
  if (i === 0) return principal / n;
  return (principal * i) / (1 - Math.pow(1 + i, -n));
}

export function LoanCalculator({
  goalId,
  loan,
  years: initialYears,
  rate: initialRate,
  income,
}: {
  goalId: string;
  loan: number;
  years: number;
  rate: number;
  income: number;
}) {
  const [years, setYears] = useState(initialYears);
  const [rate, setRate] = useState(initialRate);
  const [, startTransition] = useTransition();
  const yearOpts = YEARS.includes(years) ? YEARS : [...YEARS, years].sort((a, b) => a - b);
  const rateOpts = RATES.includes(rate) ? RATES : [...RATES, rate].sort((a, b) => a - b);
  const pay = loan > 0 ? monthlyPayment(loan, rate, years) : 0;
  const pct = income > 0 ? (pay / income) * 100 : null;
  const color = pct === null ? "" : pct <= 40 ? "var(--neon)" : pct <= 50 ? "#F5B454" : "#FF8A80";

  function pick(y: number, r: number) {
    setYears(y);
    setRate(r);
    startTransition(() => saveLoanChoice(goalId, y, r));
  }
  const pill = (on: boolean) =>
    `h-[38px] flex-1 rounded-full text-[13px] font-extrabold ${on ? "bg-neon text-neon-ink" : "bg-hero-track text-hero-ink"}`;

  return (
    <section className="flex flex-col gap-3.5 rounded-[28px] border border-hero-border bg-hero p-5 text-hero-ink">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-[17px] font-extrabold">Hitel-kalkulátor</h2>
        <span className="text-xs text-hero-muted">hitel: {formatFt(loan)}</span>
      </div>
      <div className="flex flex-col gap-1.5">
        <span className="text-xs font-bold text-hero-muted">Futamidő</span>
        <div className="flex gap-1.5">
          {yearOpts.map((y) => (
            <button key={y} type="button" aria-pressed={years === y} onClick={() => pick(y, rate)} className={pill(years === y)}>
              {y} év
            </button>
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        <span className="text-xs font-bold text-hero-muted">Éves kamat</span>
        <div className="flex gap-1.5">
          {rateOpts.map((r) => (
            <button key={r} type="button" aria-pressed={rate === r} onClick={() => pick(years, r)} className={pill(rate === r)}>
              {r.toLocaleString("hu-HU")}%
            </button>
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-0.5 pt-1" aria-live="polite">
        <span className="text-xs text-hero-muted">Havi törlesztő</span>
        <span className="font-display text-[34px] font-semibold tracking-[-0.03em]">
          {formatNumber(pay)} <span className="text-lg text-neon">Ft</span>
        </span>
      </div>
      {pct !== null ? (
        <div className="flex flex-col gap-1.5">
          <div className="relative h-2.5 rounded-[5px] bg-hero-track">
            <div className="absolute inset-y-0 left-0 rounded-[5px]" style={{ width: `${Math.min(pct, 100)}%`, background: color }} />
            <div className="absolute -top-1 -bottom-1 left-1/2 w-0.5 bg-hero-ink" />
          </div>
          <div className="flex justify-between text-xs">
            <span className="font-extrabold" style={{ color }}>
              {Math.round(pct)}% a havi bevételedből
            </span>
            <span className="text-hero-muted">50%</span>
          </div>
          <span className="text-xs leading-relaxed text-hero-muted">
            {pct <= 40
              ? "Ez kényelmesen kifér a bevételedből."
              : pct <= 50
                ? "Ez szoros, de még vállalható lehet. A pontos határt a bank mondja meg."
                : "Ez valószínűleg túl magas: a bankok jövedelemhez kötött korlátja miatt ekkora törlesztőt nehéz lesz megkapni. Nagyobb önerő vagy hosszabb futamidő segíthet."}
          </span>
        </div>
      ) : (
        <span className="text-xs text-hero-muted">
          Ha a Fiókomban felveszed a rendszeres bevételedet (fizetés), megmutatom, hányadát vinné el a törlesztő.
        </span>
      )}
      <p className="text-[11px] leading-relaxed text-hero-muted opacity-80">
        Becslés: a valós ajánlatban más lehet a kamat, és jöhetnek díjak, biztosítás.
      </p>
    </section>
  );
}
