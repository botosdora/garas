import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SubPageHeader } from "@/components/SubPageHeader";
import { ICON_NAMES } from "@/components/CategoryIcon";
import { requireLedger } from "@/lib/session";
import { loadCategories } from "@/lib/settings";
import { formatNumber } from "@/lib/format";
import { ArchiveCategoryForm, BudgetForm, CategoryForm } from "../../FinanceForms";

export const metadata: Metadata = { title: "Kategória · Garas" };

export default async function CategoryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { ledger } = await requireLedger();
  const { nodes } = await loadCategories(ledger.ledger_id, ledger.month_start_day);
  const cat = nodes.find((n) => n.id === id);
  if (!cat) notFound();
  const expense = cat.kind === "expense";
  const back = `/fiokom/kategoriak${expense ? "" : "?tipus=bevetel"}`;
  const subBudgets = cat.subs.reduce((s, x) => s + (x.budget ?? 0), 0);

  return (
    <>
      <SubPageHeader back={back} title={cat.name} />
      <main className="flex flex-col gap-3.5 px-4 pt-3 pb-[110px]">
        {expense && (
          <section className="flex flex-col gap-3 rounded-[28px] border border-card-border bg-card p-5">
            <h2 className="text-[17px] font-extrabold">Keret</h2>
            <BudgetForm categoryId={cat.id} budget={cat.budget} spent={cat.spent} />
            {cat.budget && subBudgets > cat.budget ? (
              <p className="text-xs font-bold text-warn">
                Az alkategóriák keretei együtt ({formatNumber(subBudgets)} Ft) többek, mint a főkategória kerete.
              </p>
            ) : null}
          </section>
        )}

        <section className="flex flex-col gap-1 rounded-[28px] border border-card-border bg-card p-5">
          <h2 className="pb-2 text-[17px] font-extrabold">Alkategóriák</h2>
          {cat.subs.length === 0 && <p className="pb-2 text-sm text-muted">Még nincs alkategóriája.</p>}
          {cat.subs.map((s) => (
            <details key={s.id} className="group border-t border-line py-2.5 first-of-type:border-t-0">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-2">
                <span className="text-sm font-extrabold">{s.name}</span>
                <span className="text-xs font-bold text-muted">
                  {s.budget ? `${formatNumber(s.spent)} / ${formatNumber(s.budget)} Ft` : formatNumber(s.spent) + " Ft"}
                  <span className="ml-2 group-open:hidden">›</span>
                </span>
              </summary>
              <div className="flex flex-col gap-4 pt-3">
                <CategoryForm id={s.id} kind={cat.kind} name={s.name} />
                {expense && <BudgetForm categoryId={s.id} budget={s.budget} spent={s.spent} />}
                <ArchiveCategoryForm id={s.id} isSub />
              </div>
            </details>
          ))}
          <details className="border-t border-line pt-2.5">
            <summary className="cursor-pointer list-none text-sm font-extrabold text-accent">+ Új alkategória</summary>
            <div className="pt-3">
              <CategoryForm parentId={cat.id} kind={cat.kind} submit="Alkategória felvétele" />
            </div>
          </details>
        </section>

        <details className="rounded-[28px] border border-card-border bg-card p-5">
          <summary className="cursor-pointer list-none text-[17px] font-extrabold">Név és ikon ›</summary>
          <div className="pt-4">
            <CategoryForm id={cat.id} kind={cat.kind} name={cat.name} icon={cat.icon} icons={ICON_NAMES} />
          </div>
        </details>
        <ArchiveCategoryForm id={cat.id} isSub={false} />
      </main>
    </>
  );
}
