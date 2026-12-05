import "server-only";
import { createClient } from "@/lib/supabase/server";
import { addDays as addDaysIso, parseIso, periodFor, previousPeriodStart, toIso, todayIso } from "@/lib/dates";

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
  /** a főkategória rögzített színhelye (0–7), -1 = semleges szürke */
  colorIdx: number;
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
    supabase.from("categories").select("id, parent_id, name, icon, kind, position, created_at").eq("ledger_id", ledgerId),
  ]);
  const err = [txRes, recRes, catRes].find((r) => r.error)?.error;
  if (err) throw new Error(err.message);

  const cats = new Map((catRes.data ?? []).map((c) => [c.id, c]));
  // Szín: a ténylegesen használt főkategóriák kapnak színt, a használat gyakorisága szerint
  // (minden hónapra közös, így egy kategória színe nem vált hónapról hónapra vagy szűréskor).
  const [usedTx, usedRec] = await Promise.all([
    supabase
      .from("transactions")
      .select("category_id")
      .eq("ledger_id", ledgerId)
      .eq("kind", kind)
      .not("category_id", "is", null)
      .order("occurred_on", { ascending: false })
      .limit(3000),
    supabase.from("recurring_items").select("category_id").eq("ledger_id", ledgerId).eq("kind", kind),
  ]);
  const usage = new Map<string, number>();
  for (const r of [...(usedTx.data ?? []), ...(usedRec.data ?? [])]) {
    const c = r.category_id ? cats.get(r.category_id) : undefined;
    if (!c) continue;
    const top = c.parent_id ?? c.id;
    usage.set(top, (usage.get(top) ?? 0) + 1);
  }
  const topOrder = (catRes.data ?? [])
    .filter((c) => !c.parent_id && c.kind === kind && usage.has(c.id))
    .sort(
      (a, b) =>
        usage.get(b.id)! - usage.get(a.id)! || a.position - b.position || a.created_at.localeCompare(b.created_at),
    )
    .map((c) => c.id);
  const colorIdx = (topId: string | null) => {
    const i = topId ? topOrder.indexOf(topId) : -1;
    return i >= 0 && i < 8 ? i : -1;
  };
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
      colorIdx: colorIdx(d.topId),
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
      colorIdx: colorIdx(d.topId),
    });
  }
  // Napok szerint csökkenő sorrend; egy napon belül a rendszeresek a végén.
  items.sort((a, b) => b.date.localeCompare(a.date) || Number(a.recurring) - Number(b.recurring));

  // Trend: az előző 5 hónap + a nézett hónap összege (egy lekérdezéssel)
  const starts: string[] = [period.start];
  for (let i = 0; i < 5; i++) starts.unshift(previousPeriodStart(starts[0], startDay));
  const [trendTx, trendOcc] = await Promise.all([
    supabase
      .from("transactions")
      .select("amount, occurred_on")
      .eq("ledger_id", ledgerId)
      .eq("kind", kind)
      .gte("occurred_on", starts[0])
      .lt("occurred_on", period.start),
    supabase.rpc("recurring_occurrences", {
      p_ledger_id: ledgerId,
      p_from: starts[0],
      p_to: addDaysIso(period.start, -1),
    }),
  ]);
  const totals = new Map<string, number>(starts.map((st) => [st, 0]));
  const add = (d: string, n: number) => {
    const st = periodFor(d, startDay).start;
    if (totals.has(st)) totals.set(st, totals.get(st)! + n);
  };
  for (const t of trendTx.data ?? []) add(t.occurred_on, t.amount);
  for (const o of trendOcc.data ?? []) if (o.kind === kind) add(o.occurs_on, o.amount);
  // a nézett hónap összege a fenti listából (ugyanaz, mint a kördiagramé)
  totals.set(period.start, items.reduce((sum, i) => sum + i.amount, 0));
  const trend = starts.map((st) => ({ start: st, month: periodFor(st, startDay).labelMonth, total: totals.get(st)! }));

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
    trend,
  };
}
