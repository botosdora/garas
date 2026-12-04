import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { requireLedger } from "@/lib/session";
import { todayIso } from "@/lib/dates";
import { QuickEntry } from "./QuickEntry";

export const metadata: Metadata = { title: "Új tétel · Garas" };

export default async function QuickEntryPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string; vissza?: string; tipus?: string; cel?: string }>;
}) {
  const { id: editId, vissza, tipus, cel } = await searchParams;
  const { ledger } = await requireLedger();
  const supabase = await createClient();
  const id = ledger.ledger_id;

  // Szerkesztésnél a meglévő tétel (csak kiadás, bevétel, félretétel szerkeszthető itt).
  const editing = editId && /^[0-9a-f-]{36}$/i.test(editId)
    ? (
        await supabase
          .from("transactions")
          .select("id, kind, amount, occurred_on, category_id, account_id, asset_id, goal_id, note")
          .eq("id", editId)
          .eq("ledger_id", id)
          .in("kind", ["expense", "income", "saving"])
          .maybeSingle()
      ).data
    : null;
  // Csak a saját oldalainkra lépünk vissza.
  const backTo = vissza && vissza.startsWith("/") && !vissza.startsWith("//") ? vissza : "/";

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
      .select("kind, category_id, amount, note, account_id")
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
  // Gyors ismétlés: a leggyakoribb (kategória + összeg + megjegyzés) párosok
  const combos = new Map<string, { n: number; kind: string; categoryId: string; amount: number; note: string; accountId: string | null }>();
  for (const t of recent.data ?? []) {
    if (!t.category_id || !all.some((c) => c.id === t.category_id)) continue;
    const key = `${t.kind}|${t.category_id}|${t.amount}|${t.note ?? ""}`;
    const c = combos.get(key);
    if (c) c.n++;
    else
      combos.set(key, { n: 1, kind: t.kind, categoryId: t.category_id, amount: t.amount, note: t.note ?? "", accountId: t.account_id });
  }
  const quick = [...combos.values()]
    .filter((c) => c.n >= 2)
    .sort((a, b) => b.n - a.n)
    .slice(0, 6)
    .map((c) => {
      const cat = all.find((x) => x.id === c.categoryId)!;
      return {
        kind: c.kind as "expense" | "income",
        topId: cat.parent_id ?? cat.id,
        subId: cat.parent_id ? cat.id : null,
        label: cat.name,
        amount: c.amount,
        note: c.note,
        accountId: c.accountId,
      };
    });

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
      quick={editing ? [] : quick}
      cardAccountId={card?.id ?? null}
      cashAccountId={cash?.id ?? null}
      assets={assets.data ?? []}
      goals={goals.data ?? []}
      backTo={backTo}
      preset={{
        kind: tipus === "felretetel" ? "saving" : tipus === "bevetel" ? "income" : "expense",
        goalId: (goals.data ?? []).some((g) => g.id === cel) ? cel! : null,
      }}
      initial={
        editing
          ? {
              id: editing.id,
              kind: editing.kind as "expense" | "income" | "saving",
              amount: editing.amount,
              occurredOn: editing.occurred_on,
              topId: all.find((c) => c.id === editing.category_id)?.parent_id ?? editing.category_id,
              subId: all.find((c) => c.id === editing.category_id)?.parent_id ? editing.category_id : null,
              cash: !!cash && editing.account_id === cash.id,
              assetId: editing.asset_id,
              goalId: editing.goal_id,
              note: editing.note ?? "",
            }
          : null
      }
    />
  );
}
