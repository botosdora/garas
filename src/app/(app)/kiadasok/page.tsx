import type { Metadata } from "next";
import { PageHeader } from "@/components/PageHeader";
import { loadExpenses } from "@/lib/expenses";
import { requireLedger } from "@/lib/session";
import { ExpensesView } from "./ExpensesView";
import { TypeTabs } from "./TypeTabs";
import { Budgets } from "./Budgets";
import { loadOverview } from "@/lib/overview";

export const metadata: Metadata = { title: "Kiadások · Garas" };

export default async function ExpensesPage({
  searchParams,
}: {
  searchParams: Promise<{ ho?: string; tipus?: string }>;
}) {
  const { ho, tipus } = await searchParams;
  const { ledger } = await requireLedger();
  if (tipus === "keretek") {
    const o = await loadOverview(ledger.ledger_id, ledger.month_start_day);
    return (
      <>
        <PageHeader title="Keretek" />
        <TypeTabs current="budgets" />
        <Budgets
          budgets={o.budgets}
          elapsed={o.month.elapsed}
          daysLeft={o.month.daysLeft}
          plan={{
            income: o.month.income,
            recurring: o.month.recurringExpenseTotal,
            saving: o.month.plannedSaving,
            budgets: o.budgets.filter((b) => !b.parentName).reduce((s, b) => s + b.amount, 0),
          }}
        />
      </>
    );
  }
  const kind = tipus === "bevetel" ? "income" : "expense";
  const data = await loadExpenses(ledger.ledger_id, ledger.month_start_day, ho, kind);
  return (
    <>
      <PageHeader title={kind === "income" ? "Bevételek" : "Kiadások"} />
      <TypeTabs current={kind} ho={data.isCurrent ? undefined : data.period.start} />
      <ExpensesView {...data} kind={kind} />
    </>
  );
}
