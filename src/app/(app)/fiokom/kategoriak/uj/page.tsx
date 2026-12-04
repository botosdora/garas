import type { Metadata } from "next";
import { SubPageHeader } from "@/components/SubPageHeader";
import { ICON_NAMES } from "@/components/CategoryIcon";
import { CategoryForm } from "../../FinanceForms";

export const metadata: Metadata = { title: "Új kategória · Garas" };

export default async function NewCategoryPage({ searchParams }: { searchParams: Promise<{ tipus?: string }> }) {
  const { tipus } = await searchParams;
  const kind = tipus === "bevetel" ? "income" : "expense";
  return (
    <>
      <SubPageHeader back={`/fiokom/kategoriak${kind === "income" ? "?tipus=bevetel" : ""}`} title="Új kategória" />
      <main className="flex flex-col gap-3.5 px-4 pt-3 pb-[110px]">
        <section className="rounded-[28px] border border-card-border bg-card p-5">
          <CategoryForm kind={kind} icons={ICON_NAMES} submit="Kategória felvétele" />
        </section>
      </main>
    </>
  );
}
