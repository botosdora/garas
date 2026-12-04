import type { Metadata } from "next";
import { SubPageHeader } from "@/components/SubPageHeader";
import { requireLedger } from "@/lib/session";
import { loadSavings } from "@/lib/savings";
import { ReallocateForm } from "../Forms";

export const metadata: Metadata = { title: "Átcsoportosítás · Garas" };

export default async function ReallocatePage({ searchParams }: { searchParams: Promise<{ hova?: string }> }) {
  const { hova } = await searchParams;
  const { ledger } = await requireLedger();
  const s = await loadSavings(ledger.ledger_id, ledger.month_start_day);
  const options = [
    { value: "", label: "Általános", balance: s.general },
    ...s.goals.map((g) => ({ value: g.id, label: g.name, balance: g.balance })),
  ];
  const to = hova && s.goals.some((g) => g.id === hova) ? hova : s.goals[0]?.id;
  return (
    <>
      <SubPageHeader back={hova ? `/megtakaritasok/cel/${hova}` : "/megtakaritasok"} title="Átcsoportosítás" />
      <main className="flex flex-col gap-3.5 px-4 pt-3 pb-[110px]">
        {s.goals.length === 0 ? (
          <p className="rounded-[28px] bg-card p-5 text-sm text-muted">Előbb vegyél fel egy célt.</p>
        ) : (
          <ReallocateForm options={options} defaultFrom="" defaultTo={to} back={hova ? "cel" : undefined} />
        )}
      </main>
    </>
  );
}
