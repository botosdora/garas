import type { Metadata } from "next";
import { SubPageHeader } from "@/components/SubPageHeader";
import { requireLedger } from "@/lib/session";
import { formOptions } from "../../options";
import { RecurringCreateForm } from "../../FinanceForms";

export const metadata: Metadata = { title: "Új rendszeres tétel · Garas" };

export default async function NewRecurringPage({ searchParams }: { searchParams: Promise<{ tipus?: string }> }) {
  const { tipus } = await searchParams;
  const kind = tipus === "bevetel" ? "income" : "expense";
  const { ledger } = await requireLedger();
  const { categories, accounts } = await formOptions(ledger.ledger_id, kind);
  return (
    <>
      <SubPageHeader back="/fiokom/rendszeres" title={kind === "income" ? "Rendszeres bevétel" : "Rendszeres kiadás"} />
      <main className="flex flex-col gap-3.5 px-4 pt-3 pb-[110px]">
        <RecurringCreateForm kind={kind} categories={categories} accounts={accounts} />
      </main>
    </>
  );
}
