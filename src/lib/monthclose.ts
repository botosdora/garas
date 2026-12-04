import "server-only";
import { createClient } from "@/lib/supabase/server";
import { addDays, periodFor, previousPeriodStart, todayIso } from "@/lib/dates";
import { loadExpenses } from "@/lib/expenses";
import { totalsOn } from "@/lib/wealth";

// Havi zárás: egy pénzügyi hónap összefoglalója az előzőhöz mérve.
export async function loadMonthClose(ledgerId: string, startDay: number, requested?: string) {
  const today = todayIso();
  const current = periodFor(today, startDay);
  // alapból a legutóbb lezárult hónap
  const start =
    requested && /^\d{4}-\d{2}-\d{2}$/.test(requested) && periodFor(requested, startDay).start <= current.start
      ? periodFor(requested, startDay).start
      : previousPeriodStart(current.start, startDay);
  const prevStart = previousPeriodStart(start, startDay);

  const [exp, prevExp, inc, wealthEnd, wealthPrev, saves] = await Promise.all([
    loadExpenses(ledgerId, startDay, start, "expense"),
    loadExpenses(ledgerId, startDay, prevStart, "expense"),
    loadExpenses(ledgerId, startDay, start, "income"),
    totalsOn(ledgerId, start === current.start ? today : addDays(periodFor(start, startDay).end, 0)),
    totalsOn(ledgerId, addDays(start, -1)),
    (async () => {
      const supabase = await createClient();
      const p = periodFor(start, startDay);
      const { data } = await supabase
        .from("transactions")
        .select("kind, amount, account_id")
        .eq("ledger_id", ledgerId)
        .in("kind", ["saving", "withdrawal"])
        .gte("occurred_on", p.start)
        .lte("occurred_on", p.end);
      return (data ?? []).reduce(
        (s, t) => s + (t.kind === "saving" ? (t.account_id ? t.amount : 0) : -t.amount),
        0,
      );
    })(),
  ]);

  const sumBy = (items: typeof exp.items) => {
    const m = new Map<string, { name: string; amount: number; colorIdx: number }>();
    for (const i of items) {
      const k = i.topId ?? "egyeb";
      const g = m.get(k) ?? { name: i.topName, amount: 0, colorIdx: i.colorIdx };
      g.amount += i.amount;
      m.set(k, g);
    }
    return m;
  };
  const now = sumBy(exp.items);
  const before = sumBy(prevExp.items);
  const categories = [...new Set([...now.keys(), ...before.keys()])]
    .map((k) => ({
      key: k,
      name: (now.get(k) ?? before.get(k))!.name,
      colorIdx: (now.get(k) ?? before.get(k))!.colorIdx,
      amount: now.get(k)?.amount ?? 0,
      previous: before.get(k)?.amount ?? 0,
    }))
    .sort((a, b) => b.amount - a.amount || b.previous - a.previous);

  const expense = exp.items.reduce((s, i) => s + i.amount, 0);
  const prevExpense = prevExp.items.reduce((s, i) => s + i.amount, 0);
  const income = inc.items.reduce((s, i) => s + i.amount, 0);
  const biggestUp = [...categories].sort((a, b) => b.amount - b.previous - (a.amount - a.previous))[0];
  const biggestDown = [...categories].sort((a, b) => a.amount - a.previous - (b.amount - b.previous))[0];

  return {
    start,
    label: exp.label,
    prevLabel: prevExp.label,
    isCurrent: start === current.start,
    prevStart,
    nextStart: start < current.start ? exp.nextStart : null,
    income,
    expense,
    prevExpense,
    saved: saves,
    wealthChange: wealthEnd.total - wealthPrev.total,
    categories,
    biggestUp: biggestUp && biggestUp.amount - biggestUp.previous > 0 ? biggestUp : null,
    biggestDown: biggestDown && biggestDown.amount - biggestDown.previous < 0 ? biggestDown : null,
  };
}
