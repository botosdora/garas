import "server-only";
import { createClient } from "@/lib/supabase/server";

/** Választólisták a Fiókom űrlapjaihoz: kategóriák (alkategóriákkal) és számlák. */
export async function formOptions(ledgerId: string, kind: "income" | "expense") {
  const supabase = await createClient();
  const [catRes, accRes] = await Promise.all([
    supabase
      .from("categories")
      .select("id, parent_id, name, position")
      .eq("ledger_id", ledgerId)
      .eq("kind", kind)
      .is("archived_at", null)
      .order("position"),
    supabase.from("accounts").select("id, name, kind").eq("ledger_id", ledgerId).is("archived_at", null),
  ]);
  const cats = catRes.data ?? [];
  const categories = cats
    .filter((c) => !c.parent_id)
    .flatMap((c) => [
      { value: c.id, label: c.name },
      ...cats.filter((s) => s.parent_id === c.id).map((s) => ({ value: s.id, label: `${c.name} › ${s.name}` })),
    ]);
  const accounts = (accRes.data ?? [])
    .sort((a, b) => (a.kind === "checking" ? -1 : 1) - (b.kind === "checking" ? -1 : 1))
    .map((a) => ({ value: a.id, label: a.name }));
  return { categories, accounts };
}
