import "server-only";
import { createClient } from "@/lib/supabase/server";
import { periodFor, todayIso } from "@/lib/dates";

// A Fiókom pénzügyi beállításainak adatai: rendszeres tételek, kategóriák, keretek.

export type RecurringView = {
  id: string;
  kind: "income" | "expense";
  name: string;
  amount: number;
  day: number;
  categoryId: string | null;
  categoryName: string | null;
  accountId: string | null;
  startsOn: string;
  endsOn: string | null;
  /** az e havi alkalom napja, ha van (kihagyás nélkül) */
  thisMonth: string | null;
  /** ebben a hónapban ki van hagyva */
  skipped: boolean;
  /** a naptári hónap első napja, amelyre a kihagyás vonatkozik */
  skipMonth: string;
};

export async function loadRecurring(ledgerId: string, startDay: number) {
  const supabase = await createClient();
  const today = todayIso();
  const period = periodFor(today, startDay);
  const [itemRes, amtRes, occRes, skipRes, catRes] = await Promise.all([
    supabase
      .from("recurring_items")
      .select("id, kind, name, category_id, account_id, day_of_month, starts_on, ends_on")
      .eq("ledger_id", ledgerId)
      .order("day_of_month"),
    supabase
      .from("recurring_amounts")
      .select("recurring_id, amount, valid_from")
      .eq("ledger_id", ledgerId)
      .order("valid_from", { ascending: false }),
    supabase.rpc("recurring_occurrences", { p_ledger_id: ledgerId, p_from: period.start, p_to: period.end }),
    supabase.from("recurring_skips").select("recurring_id, month").eq("ledger_id", ledgerId),
    supabase.from("categories").select("id, name, parent_id").eq("ledger_id", ledgerId),
  ]);
  const err = [itemRes, amtRes, occRes, skipRes, catRes].find((r) => r.error)?.error;
  if (err) throw new Error(err.message);
  const cats = new Map((catRes.data ?? []).map((c) => [c.id, c]));

  return (itemRes.data ?? []).map((r): RecurringView => {
    // A mostani összeg: a ma érvényes, vagy ha még nem indult, az első
    const amounts = (amtRes.data ?? []).filter((a) => a.recurring_id === r.id);
    const amount = (amounts.find((a) => a.valid_from <= today) ?? amounts.at(-1))?.amount ?? 0;
    const occ = (occRes.data ?? []).find((o) => o.recurring_id === r.id);
    // Az e havi alkalom naptári hónapja (a kezdőnaptól függően a periódus első vagy második hónapja)
    const [py, pm] = period.start.split("-").map(Number);
    const inSecond = r.day_of_month < startDay;
    const skipMonth = `${inSecond && pm === 12 ? py + 1 : py}-${String(inSecond ? (pm % 12) + 1 : pm).padStart(2, "0")}-01`;
    const skipped = (skipRes.data ?? []).some((s) => s.recurring_id === r.id && s.month === skipMonth);
    const cat = r.category_id ? cats.get(r.category_id) : undefined;
    const parent = cat?.parent_id ? cats.get(cat.parent_id) : undefined;
    return {
      id: r.id,
      kind: r.kind as "income" | "expense",
      name: r.name,
      amount,
      day: r.day_of_month,
      categoryId: r.category_id,
      categoryName: cat ? (parent ? `${parent.name} › ${cat.name}` : cat.name) : null,
      accountId: r.account_id,
      startsOn: r.starts_on,
      endsOn: r.ends_on,
      thisMonth: occ?.occurs_on ?? null,
      skipped,
      skipMonth,
    };
  });
}

/** Aktív = még nem szűnt meg (nincs vége, vagy a vége ma vagy később van). */
export function isActive(r: RecurringView, today = todayIso()) {
  return !r.endsOn || r.endsOn >= today;
}

export type CategoryNode = {
  id: string;
  name: string;
  icon: string | null;
  kind: "expense" | "income";
  budget: number | null;
  spent: number;
  subs: { id: string; name: string; budget: number | null; spent: number }[];
};

export async function loadCategories(ledgerId: string, startDay: number) {
  const supabase = await createClient();
  const today = todayIso();
  const period = periodFor(today, startDay);
  const [catRes, budRes, txRes, occRes] = await Promise.all([
    supabase
      .from("categories")
      .select("id, parent_id, kind, name, icon, position")
      .eq("ledger_id", ledgerId)
      .is("archived_at", null)
      .order("position")
      .order("created_at"),
    supabase
      .from("budgets")
      .select("category_id, amount, valid_from")
      .eq("ledger_id", ledgerId)
      .lte("valid_from", period.end)
      .order("valid_from", { ascending: false }),
    supabase
      .from("transactions")
      .select("category_id, amount")
      .eq("ledger_id", ledgerId)
      .eq("kind", "expense")
      .gte("occurred_on", period.start)
      .lte("occurred_on", period.end),
    supabase.rpc("recurring_occurrences", { p_ledger_id: ledgerId, p_from: period.start, p_to: period.end }),
  ]);
  const err = [catRes, budRes, txRes, occRes].find((r) => r.error)?.error;
  if (err) throw new Error(err.message);

  const budget = new Map<string, number>();
  for (const b of budRes.data ?? []) if (!budget.has(b.category_id)) budget.set(b.category_id, b.amount);
  const spent = new Map<string, number>();
  const add = (id: string | null, n: number) => id && spent.set(id, (spent.get(id) ?? 0) + n);
  for (const t of txRes.data ?? []) add(t.category_id, t.amount);
  for (const o of occRes.data ?? []) if (o.kind === "expense") add(o.category_id, o.amount);

  const all = catRes.data ?? [];
  const nodes: CategoryNode[] = all
    .filter((c) => !c.parent_id)
    .map((c) => {
      const subs = all
        .filter((s) => s.parent_id === c.id)
        .map((s) => ({ id: s.id, name: s.name, budget: budget.get(s.id) || null, spent: spent.get(s.id) ?? 0 }));
      return {
        id: c.id,
        name: c.name,
        icon: c.icon,
        kind: c.kind as "expense" | "income",
        budget: budget.get(c.id) || null,
        spent: (spent.get(c.id) ?? 0) + subs.reduce((s, x) => s + x.spent, 0),
        subs,
      };
    });
  return { period, nodes };
}
