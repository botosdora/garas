import "server-only";
import { createClient } from "@/lib/supabase/server";
import { parseIso, periodFor, previousPeriodStart, toIso, todayIso } from "@/lib/dates";

// A Kiadások oldal adatai egy pénzügyi hónapra (kiadások vagy bevételek).

export type ExpenseItem = {
  key: string;
  /** a tétel azonosítója; rendszeres alkalomnál null (azt nem itt szerkesztjük) */
  id: string | null;
  date: string;
  amount: number;
  title: string;
  topId: string | null;
  topName: string;
  topIcon: string | null;
  subName: string | null;
  note: string | null;
  recurring: boolean;
};

export async function loadExpenses(
  ledgerId: string,
  startDay: number,
  requestedStart?: string,
  kind: "expense" | "income" = "expense",
) {
  const supabase = await createClient();
  const today = todayIso();
  const current = periodFor(today, startDay);
  // A kért hónap (?ho=ÉÉÉÉ-HH-NN), de jövőbeli hónapot nem mutatunk.
  let period = current;
  if (requestedStart && /^\d{4}-\d{2}-\d{2}$/.test(requestedStart)) {
    const p = periodFor(requestedStart, startDay);
    if (p.start < current.start) period = p;
  }
  const isCurrent = period.start === current.start;
  const until = isCurrent ? today : period.end; // a rendszeresekből csak a már esedékeseket

  const [txRes, recRes, catRes] = await Promise.all([
    supabase
      .from("transactions")
      .select("id, amount, category_id, occurred_on, note, created_at")
      .eq("ledger_id", ledgerId)
      .eq("kind", kind)
      .gte("occurred_on", period.start)
      .lte("occurred_on", period.end)
      .order("occurred_on", { ascending: false })
      .order("created_at", { ascending: false }),
    supabase.rpc("recurring_occurrences", { p_ledger_id: ledgerId, p_from: period.start, p_to: until }),
    supabase.from("categories").select("id, parent_id, name, icon").eq("ledger_id", ledgerId),
  ]);
  const err = [txRes, recRes, catRes].find((r) => r.error)?.error;
  if (err) throw new Error(err.message);

  const cats = new Map((catRes.data ?? []).map((c) => [c.id, c]));
  const describe = (categoryId: string | null) => {
    const cat = categoryId ? cats.get(categoryId) : undefined;
    if (!cat) return { topId: null, topName: "Egyéb", topIcon: "dots", subName: null };
    const top = cat.parent_id ? cats.get(cat.parent_id) ?? cat : cat;
    return { topId: top.id, topName: top.name, topIcon: top.icon, subName: cat.parent_id ? cat.name : null };
  };

  const items: ExpenseItem[] = [];
  for (const t of txRes.data ?? []) {
    const d = describe(t.category_id);
    items.push({
      key: t.id,
      id: t.id,
      date: t.occurred_on,
      amount: t.amount,
      title: d.subName ?? d.topName,
      ...d,
      note: t.note,
      recurring: false,
    });
  }
  for (const o of recRes.data ?? []) {
    if (o.kind !== kind) continue;
    const d = describe(o.category_id);
    items.push({
      key: `r-${o.recurring_id}-${o.occurs_on}`,
      id: null,
      date: o.occurs_on,
      amount: o.amount,
      title: o.name,
      ...d,
      note: null,
      recurring: true,
    });
  }
  // Napok szerint csökkenő sorrend; egy napon belül a rendszeresek a végén.
  items.sort((a, b) => b.date.localeCompare(a.date) || Number(a.recurring) - Number(b.recurring));

  const s = parseIso(period.start);
  const labelYear = startDay <= 15 ? s.y : s.m === 12 ? s.y + 1 : s.y;
  return {
    today,
    period,
    label: { month: period.labelMonth, year: labelYear },
    prevStart: previousPeriodStart(period.start, startDay),
    nextStart: isCurrent ? null : toIso(s.y, s.m + 1, startDay),
    isCurrent,
    items,
  };
}
