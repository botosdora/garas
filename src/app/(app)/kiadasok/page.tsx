import type { Metadata } from "next";
import { PageHeader } from "@/components/PageHeader";
import { loadExpenses } from "@/lib/expenses";
import { requireLedger } from "@/lib/session";
import { ExpensesView } from "./ExpensesView";

export const metadata: Metadata = { title: "Kiadások · Garas" };

export default async function ExpensesPage({
  searchParams,
}: {
  searchParams: Promise<{ ho?: string; tipus?: string }>;
}) {
  const { ho, tipus } = await searchParams;
  const kind = tipus === "bevetel" ? "income" : "expense";
  const { ledger } = await requireLedger();
  const data = await loadExpenses(ledger.ledger_id, ledger.month_start_day, ho, kind);
  return (
    <>
      <PageHeader title={kind === "income" ? "Bevételek" : "Kiadások"} />
      <ExpensesView {...data} kind={kind} />
    </>
  );
}
