import type { Metadata } from "next";
import { SubPageHeader } from "@/components/SubPageHeader";
import { requireLedger } from "@/lib/session";
import { loadGoals } from "@/lib/savings";
import { AssetCreateForm } from "../../Forms";

export const metadata: Metadata = { title: "Új megtakarítás · Garas" };

export default async function NewAssetPage() {
  const { ledger } = await requireLedger();
  const goals = await loadGoals(ledger.ledger_id);
  return (
    <>
      <SubPageHeader back="/megtakaritasok" title="Új megtakarítás" />
      <main className="flex flex-col gap-3.5 px-4 pt-3 pb-[110px]">
        <AssetCreateForm goals={goals.map((g) => ({ value: g.id, label: g.name }))} />
      </main>
    </>
  );
}
