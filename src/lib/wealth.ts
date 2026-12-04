import "server-only";
import { createClient } from "@/lib/supabase/server";
import { addDays, parseIso, periodFor, previousPeriodStart, toIso, todayIso } from "@/lib/dates";
import { loadGoals } from "@/lib/savings";

// A Vagyon oldal adatai. A görbe pontjai a pénzügyi hónapok végi állapotok:
// a számlák és megtakarítások egyenlegét az adott napra visszaszámoljuk.

export type WealthRange = "6" | "12" | "mind";

export async function totalsOn(ledgerId: string, on: string) {
  const supabase = await createClient();
  const [acc, ast] = await Promise.all([
    supabase.rpc("account_balances", { p_ledger_id: ledgerId, p_on: on }),
    supabase.rpc("asset_balances", { p_ledger_id: ledgerId, p_on: on }),
  ]);
  const free = (acc.data ?? []).reduce((s, a) => s + a.balance, 0);
  const saved = (ast.data ?? []).reduce((s, a) => s + a.balance, 0);
  return { free, saved, total: free + saved };
}

export async function loadWealth(ledgerId: string, startDay: number, range: WealthRange) {
  const supabase = await createClient();
  const today = todayIso();
  const current = periodFor(today, startDay);

  const [accRes, astRes, firstTx, lastAdj, goals] = await Promise.all([
    supabase.rpc("account_balances", { p_ledger_id: ledgerId, p_on: today }),
    supabase.rpc("asset_balances", { p_ledger_id: ledgerId, p_on: today }),
    supabase
      .from("transactions")
      .select("occurred_on")
      .eq("ledger_id", ledgerId)
      .order("occurred_on")
      .limit(1),
    supabase
      .from("transactions")
      .select("account_id, occurred_on")
      .eq("ledger_id", ledgerId)
      .eq("kind", "adjustment")
      .order("occurred_on", { ascending: false }),
    loadGoals(ledgerId),
  ]);
  const err = [accRes, astRes, firstTx, lastAdj].find((r) => r.error)?.error;
  if (err) throw new Error(err.message);

  const [{ data: accMeta }, { data: transfers }] = await Promise.all([
    supabase.from("accounts").select("id, kind, opening_date").eq("ledger_id", ledgerId).is("archived_at", null),
    supabase
      .from("transactions")
      .select("id, amount, occurred_on, note, account_id, to_account_id")
      .eq("ledger_id", ledgerId)
      .eq("kind", "transfer")
      .order("occurred_on", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(5),
  ]);

  const accounts = (accRes.data ?? [])
    .map((a) => ({
      id: a.account_id,
      name: a.name,
      kind: a.kind,
      balance: a.balance,
      reconciledOn: (lastAdj.data ?? []).find((t) => t.account_id === a.account_id)?.occurred_on ?? null,
    }))
    .sort((a, b) => (a.kind === "checking" ? -1 : 1) - (b.kind === "checking" ? -1 : 1));
  const free = accounts.reduce((s, a) => s + a.balance, 0);
  const saved = (astRes.data ?? []).reduce((s, a) => s + a.balance, 0);
  const total = free + saved;
  const generalSaved = saved - goals.reduce((s, g) => s + g.balance, 0);

  // A görbe: legkorábban az első tétel / számlanyitás hónapjától
  const starts = [firstTx.data?.[0]?.occurred_on, ...(accMeta ?? []).map((a) => a.opening_date)].filter(
    Boolean,
  ) as string[];
  const earliest = starts.sort()[0] ?? today;
  const maxMonths = range === "6" ? 6 : range === "12" ? 12 : 36;
  const ends: { on: string; month: number }[] = [];
  let start = current.start;
  for (let i = 0; i < maxMonths; i++) {
    const prevStart = previousPeriodStart(start, startDay);
    const end = addDays(start, -1);
    if (end < earliest) break;
    ends.unshift({ on: end, month: periodFor(prevStart, startDay).labelMonth });
    start = prevStart;
  }
  const history = await Promise.all(ends.map(async (e) => ({ ...e, ...(await totalsOn(ledgerId, e.on)) })));
  const points = [...history.map((h) => ({ month: h.month, total: h.total })), { month: current.labelMonth, total }];
  const previous = history.at(-1)?.total ?? null;
  const first = history[0]?.total ?? null;

  const nameOf = (id: string | null) => accounts.find((a) => a.id === id)?.name ?? "?";
  const recentTransfers = (transfers ?? []).map((t) => ({
    id: t.id,
    date: t.occurred_on,
    amount: t.amount,
    from: nameOf(t.account_id),
    to: nameOf(t.to_account_id),
    note: t.note,
  }));

  return {
    today,
    recentTransfers,
    total,
    free,
    saved,
    accounts,
    goals: goals.filter((g) => g.balance > 0).map((g) => ({ id: g.id, name: g.name, balance: g.balance })),
    generalSaved,
    points,
    change: previous !== null ? total - previous : null,
    changePct: previous ? (total - previous) / Math.abs(previous) : null,
    rangeChange: first !== null && history.length > 1 ? total - first : null,
    rangeMonths: history.length,
    currentYear: parseIso(current.start).y,
  };
}

/** Az előző néhány pénzügyi hónap végi vagyon (a főoldal kis görbéjéhez); az üres kezdő hónapok kimaradnak. */
export async function recentMonthEnds(ledgerId: string, startDay: number, count: number) {
  const current = periodFor(todayIso(), startDay);
  const ends: { on: string; month: string }[] = [];
  let start = current.start;
  for (let i = 0; i < count; i++) {
    const prevStart = previousPeriodStart(start, startDay);
    const end = addDays(start, -1);
    const label = periodFor(prevStart, startDay).labelMonth;
    ends.unshift({ on: end, month: toIso(parseIso(end).y, label + 1, 1) });
    start = prevStart;
  }
  const rows = await Promise.all(ends.map(async (e) => ({ month: e.month, total: (await totalsOn(ledgerId, e.on)).total })));
  const firstNonZero = rows.findIndex((r) => r.total !== 0);
  return firstNonZero === -1 ? [] : rows.slice(firstNonZero);
}
