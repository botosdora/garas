import type { Metadata } from "next";
import { SubPageHeader } from "@/components/SubPageHeader";
import { requireLedger } from "@/lib/session";
import { loadGoals } from "@/lib/savings";
import { GoalCreateForm } from "../../Forms";

export const metadata: Metadata = { title: "Új cél · Garas" };

export default async function NewGoalPage() {
  const { ledger } = await requireLedger();
  const goals = await loadGoals(ledger.ledger_id);
  return (
    <>
      <SubPageHeader back="/megtakaritasok" title="Új cél" />
      <main className="flex flex-col gap-3.5 px-4 pt-3 pb-[110px]">
        <GoalCreateForm hasHouse={goals.some((g) => g.kind === "house")} />
      </main>
    </>
  );
}
