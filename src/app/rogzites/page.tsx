import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { requireLedger } from "@/lib/session";
import { todayIso } from "@/lib/dates";
import { QuickEntry } from "./QuickEntry";

export const metadata: Metadata = { title: "Új tétel · Garas" };

export default async function QuickEntryPage() {
  const { ledger } = await requireLedger();
  const supabase = await createClient();
  const id = ledger.ledger_id;

  const [cats, accounts, assets, goals, recent] = await Promise.all([
    supabase
      .from("categories")
      .select("id, parent_id, kind, name, icon, position")
      .eq("ledger_id", id)
      .is("archived_at", null)
      .order("position"),
    supabase.from("accounts").select("id, kind, name, is_default").eq("ledger_id", id).is("archived_at", null),
    supabase.from("savings_assets").select("id, name").eq("ledger_id", id).is("archived_at", null).order("created_at"),
    supabase
      .from("goals")
      .select("id, name, kind")
      .eq("ledger_id", id)
      .is("archived_at", null)
      .is("achieved_at", null)
      .order("position"),
    // A gyakran használt kategóriák elöl: az utolsó 200 tétel alapján.
    supabase
      .from("transactions")
      .select("category_id")
      .eq("ledger_id", id)
      .in("kind", ["expense", "income"])
      .order("created_at", { ascending: false })
      .limit(200),
  ]);

  const all = cats.data ?? [];
  const usage = new Map<string, number>();
  for (const t of recent.data ?? []) {
    if (!t.category_id) continue;
    const cat = all.find((c) => c.id === t.category_id);
    const top = cat?.parent_id ?? t.category_id;
    usage.set(top, (usage.get(top) ?? 0) + 1);
  }
  const tops = all
    .filter((c) => !c.parent_id)
    .sort((a, b) => (usage.get(b.id) ?? 0) - (usage.get(a.id) ?? 0) || a.position - b.position)
    .map((c) => ({
      id: c.id,
      kind: c.kind as "expense" | "income",
      name: c.name,
      icon: c.icon,
      subs: all.filter((s) => s.parent_id === c.id).map((s) => ({ id: s.id, name: s.name })),
    }));

  const accs = accounts.data ?? [];
  const card = accs.find((a) => a.kind === "checking" && a.is_default) ?? accs.find((a) => a.kind === "checking") ?? null;
  const cash = accs.find((a) => a.kind === "cash") ?? null;

  return (
    <QuickEntry
      today={todayIso()}
      categories={tops}
      cardAccountId={card?.id ?? null}
      cashAccountId={cash?.id ?? null}
      assets={assets.data ?? []}
      goals={goals.data ?? []}
    />
  );
}
