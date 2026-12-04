import Link from "next/link";
import { formatFt, formatNumber } from "@/lib/format";
import type { BudgetView } from "@/lib/overview";

// A keretek egy helyen: mennyi fogyott, időarányos jelzés, „naponta még ennyit”.
export function Budgets({
  budgets,
  elapsed,
  daysLeft,
  plan,
}: {
  budgets: BudgetView[];
  elapsed: number;
  daysLeft: number;
  plan: { income: number; recurring: number; saving: number; budgets: number };
}) {
  const reserve = plan.income - plan.recurring - plan.saving - plan.budgets;
  return (
    <main className="flex flex-col gap-3.5 px-4 pb-[110px]">
      {budgets.length === 0 ? (
        <section className="rounded-[28px] border border-card-border bg-card p-5 text-sm text-muted">
          Még nincs havi keret. A{" "}
          <Link href="/fiokom/kategoriak" className="font-bold text-ink underline">
            Fiókom › Kategóriák
          </Link>{" "}
          alatt adhatsz meg kategóriánként.
        </section>
      ) : (
        <section className="flex flex-col rounded-[28px] border border-card-border bg-card px-[18px] py-2">
          {budgets.map((b) => {
            const left = b.amount - b.spent;
            const over = left < 0;
            const fast = !over && b.pct > elapsed + 0.05;
            const color = over ? "bg-danger" : fast ? "bg-[#F5B454]" : "bg-accent";
            return (
              <Link
                key={b.categoryId}
                href={`/fiokom/kategoriak/${b.categoryId}`}
                className="flex flex-col gap-2 border-t border-line py-3.5 first:border-t-0"
              >
                <span className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-[15px] font-extrabold">
                    {b.parentName && <span className="font-bold text-muted">{b.parentName} › </span>}
                    {b.name}
                  </span>
                  <span className="text-xs font-bold whitespace-nowrap text-muted">
                    {formatNumber(b.spent)} / {formatNumber(b.amount)}
                  </span>
                </span>
                <span className="relative block h-2.5 rounded-full bg-soft" aria-hidden>
                  <span className={`block h-2.5 rounded-full ${color}`} style={{ width: `${Math.min(b.pct, 1) * 100}%` }} />
                  {/* a hónapból eltelt rész jelzője */}
                  <span className="absolute -top-1 -bottom-1 w-0.5 rounded bg-ink/60" style={{ left: `${elapsed * 100}%` }} />
                </span>
                <span className={`text-xs font-bold ${over ? "text-danger" : fast ? "text-warn" : "text-muted"}`}>
                  {over
                    ? `${formatFt(-left)}-tal túllépve`
                    : `Még ${formatFt(left)}${daysLeft > 0 ? ` · napi ${formatNumber(Math.floor(left / daysLeft / 100) * 100)} Ft ${daysLeft} napra` : ""}${fast ? " · gyorsabban fogy, mint a hónap" : ""}`}
                </span>
              </Link>
            );
          })}
          <p className="border-t border-line py-3 text-[11px] text-muted">
            A függőleges vonal mutatja, a hónap mekkora része telt el. A rendszeres kiadások is beleszámítanak.
          </p>
        </section>
      )}

      <section className="flex flex-col gap-1 rounded-[28px] border border-card-border bg-card p-[18px]">
        <h2 className="pb-1 text-[17px] font-extrabold">A hónap terve</h2>
        {[
          { label: "Bevétel (a rendszeresekkel)", value: plan.income, sign: "" },
          { label: "Rendszeres kiadások", value: plan.recurring, sign: "−" },
          { label: "Tervezett félretétel", value: plan.saving, sign: "−" },
          { label: "Keretek (főkategóriák)", value: plan.budgets, sign: "−" },
        ].map((r) => (
          <div key={r.label} className="flex justify-between gap-3 border-t border-line py-2.5 text-sm first:border-t-0">
            <span className="font-bold">{r.label}</span>
            <span className="font-extrabold">
              {r.value ? r.sign : ""}
              {formatFt(r.value)}
            </span>
          </div>
        ))}
        <div className="mt-1 flex justify-between gap-3 rounded-2xl bg-hero px-4 py-3 text-hero-ink">
          <span className="text-sm font-extrabold">= Tervezetlen tartalék</span>
          <span className={`text-sm font-extrabold ${reserve < 0 ? "text-[#FF8A80]" : "text-neon"}`}>
            {reserve < 0 ? "−" : ""}
            {formatFt(Math.abs(reserve))}
          </span>
        </div>
        <p className="pt-2 text-xs text-muted">
          {reserve < 0
            ? "A keretek és a tervek együtt többek, mint a hónap bevétele."
            : "Ennyi marad a hónapban, amire még nincs se keret, se terv."}
        </p>
      </section>
    </main>
  );
}
