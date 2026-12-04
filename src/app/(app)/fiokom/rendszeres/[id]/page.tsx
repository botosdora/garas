import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SubPageHeader } from "@/components/SubPageHeader";
import { requireLedger } from "@/lib/session";
import { isActive, loadRecurring } from "@/lib/settings";
import { MONTHS, formatShortDate, monthInessive } from "@/lib/format";
import { formOptions } from "../../options";
import { RecurringEditForm, SkipForm } from "../../FinanceForms";
import { endRecurring } from "../../finance-actions";
import { DangerAction, MoreMenu } from "@/components/sheet";
import { CircleStop } from "lucide-react";

export const metadata: Metadata = { title: "Rendszeres tétel · Garas" };

export default async function RecurringItemPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { ledger } = await requireLedger();
  const items = await loadRecurring(ledger.ledger_id, ledger.month_start_day);
  const item = items.find((i) => i.id === id);
  if (!item) notFound();
  const { categories, accounts } = await formOptions(ledger.ledger_id, item.kind);
  const monthName = MONTHS[Number(item.skipMonth.slice(5, 7)) - 1];
  return (
    <>
      <SubPageHeader
        back="/fiokom/rendszeres"
        title={item.name}
        action={
          isActive(item) ? (
            <MoreMenu title={item.name}>
              <DangerAction
                action={endRecurring}
                fields={{ id: item.id }}
                icon={<CircleStop aria-hidden size={19} />}
                label="Megszüntetem"
                confirmTitle={`Megszünteted: ${item.name}?`}
                confirmBody="Mostantól nem jelenik meg, a korábbi hónapok megmaradnak."
                confirmLabel="Megszüntetem"
              />
            </MoreMenu>
          ) : undefined
        }
      />
      <main className="flex flex-col gap-3.5 px-4 pt-3 pb-[110px]">
        <RecurringEditForm item={item} categories={categories} accounts={accounts} />
        {isActive(item) && (
          <section className="flex flex-col gap-3 rounded-[28px] border border-card-border bg-card p-5">
            <h2 className="text-[17px] font-extrabold">Ebben a hónapban</h2>
            <p className="text-sm text-muted">
              {item.skipped
                ? `${monthName} hónapban kihagyva, nem számol vele az app.`
                : item.thisMonth
                  ? `Esedékes: ${formatShortDate(item.thisMonth)}. Ha most kivételesen elmarad (pl. nem volt edzőterem), hagyd ki erre a hónapra.`
                  : "Ebben a hónapban nincs esedékes alkalom."}
            </p>
            {(item.thisMonth || item.skipped) && (
              <SkipForm id={item.id} month={item.skipMonth} skipped={item.skipped} label={monthInessive(Number(item.skipMonth.slice(5, 7)) - 1)} />
            )}
          </section>
        )}
      </main>
    </>
  );
}
