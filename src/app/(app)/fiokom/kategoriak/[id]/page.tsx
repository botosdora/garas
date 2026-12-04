import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SubPageHeader } from "@/components/SubPageHeader";
import { ICON_NAMES } from "@/components/CategoryIcon";
import { requireLedger } from "@/lib/session";
import { loadCategories } from "@/lib/settings";
import { formatNumber } from "@/lib/format";
import { BudgetForm, CategoryForm } from "../../FinanceForms";
import { archiveCategory } from "../../finance-actions";
import { DangerAction, MenuSheetRow, MoreMenu, SheetButton } from "@/components/sheet";
import { ChevronRight, Pencil, Plus, Trash2 } from "lucide-react";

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
      <SubPageHeader
        back={back}
        title={cat.name}
        action={
          <MoreMenu title={cat.name}>
            <MenuSheetRow icon={<Pencil aria-hidden size={19} />} label="Név és ikon">
              <CategoryForm id={cat.id} kind={cat.kind} name={cat.name} icon={cat.icon} icons={ICON_NAMES} />
            </MenuSheetRow>
            <DangerAction
              action={archiveCategory}
              fields={{ id: cat.id }}
              icon={<Trash2 aria-hidden size={19} />}
              label="Kategória törlése"
              confirmTitle={`Törlöd: ${cat.name}?`}
              confirmBody="Az alkategóriáival együtt eltűnik a választható kategóriák közül. A régi tételek megmaradnak."
            />
          </MoreMenu>
        }
      />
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
            <SheetButton
              key={s.id}
              title={s.name}
              className="flex items-center justify-between gap-2 border-t border-line py-3 text-left first-of-type:border-t-0"
              label={
                <>
                  <span className="text-sm font-extrabold">{s.name}</span>
                  <span className="flex items-center gap-1 text-xs font-bold text-muted">
                    {s.budget ? `${formatNumber(s.spent)} / ${formatNumber(s.budget)} Ft` : `${formatNumber(s.spent)} Ft`}
                    <ChevronRight aria-hidden size={16} />
                  </span>
                </>
              }
            >
              <div className="flex flex-col gap-5 pb-2">
                <CategoryForm id={s.id} kind={cat.kind} name={s.name} />
                {expense && <BudgetForm categoryId={s.id} budget={s.budget} spent={s.spent} />}
                <DangerAction
                  action={archiveCategory}
                  fields={{ id: s.id }}
                  variant="link"
                  label="Alkategória törlése"
                  confirmTitle={`Törlöd: ${s.name}?`}
                  confirmBody="A régi tételek megmaradnak."
                />
              </div>
            </SheetButton>
          ))}
          <SheetButton
            title={`Új alkategória: ${cat.name}`}
            className="flex items-center gap-1.5 border-t border-line pt-3 text-sm font-extrabold text-accent"
            label={
              <>
                <Plus aria-hidden size={16} strokeWidth={2.6} /> Új alkategória
              </>
            }
          >
            <CategoryForm parentId={cat.id} kind={cat.kind} submit="Alkategória felvétele" />
          </SheetButton>
        </section>
      </main>
    </>
  );
}
