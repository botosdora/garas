import "server-only";
import { createClient } from "@/lib/supabase/server";
import { addDays, daysBetween, parseIso, periodFor, toIso, todayIso } from "@/lib/dates";
import { MONTHS_SHORT } from "@/lib/format";

// A Megtakarítások oldal és a célok adatai.
// Szabály: a számla nélküli félretétel (account_id = null) egy eszköz KEZDŐ EGYENLEGE,
// nem a hónap félretétele – a havi számokból kimarad.

export const ASSET_KIND_LABEL: Record<string, string> = {
  government_bond: "Állampapír",
  deposit: "Bankbetét",
  cash: "Félretett készpénz",
  other: "Egyéb megtakarítás",
};

export type GoalSummary = {
  id: string;
  name: string;
  kind: "simple" | "house";
  balance: number;
  target: number | null;
  pct: number;
  deadline: string | null;
  monthlyPlan: number | null;
  /** terv szerinti elérés (havi tervvel) – "2034 aug." */
  planDate: string | null;
  /** az eddigi tempóval */
  paceDate: string | null;
  paceMonthly: number;
  createdAt: string;
};

/** "2034-08-15" → "2034 aug." */
export function monthLabel(iso: string): string {
  const { y, m } = parseIso(iso);
  return `${y} ${MONTHS_SHORT[m - 1]}`;
}

function dateAfterMonths(today: string, months: number): string {
  const { y, m, d } = parseIso(today);
  return toIso(y, m + Math.ceil(months), Math.min(d, 28));
}

export async function loadGoals(ledgerId: string) {
  const supabase = await createClient();
  const today = todayIso();
  const since = addDays(today, -90);
  const [goalRes, gbRes, gtRes, flowRes] = await Promise.all([
    supabase
      .from("goals")
      .select("id, name, kind, target_amount, deadline, monthly_plan, position, created_at, achieved_at")
      .eq("ledger_id", ledgerId)
      .is("archived_at", null)
      .order("position")
      .order("created_at"),
    supabase.rpc("goal_balances", { p_ledger_id: ledgerId }),
    supabase.rpc("goal_targets", { p_ledger_id: ledgerId }),
    // Az elmúlt 90 nap mozgásai a tempóhoz (kezdő egyenleg nélkül)
    supabase
      .from("transactions")
      .select("kind, amount, principal, goal_id, to_goal_id, account_id")
      .eq("ledger_id", ledgerId)
      .in("kind", ["saving", "withdrawal", "reallocation"])
      .gte("occurred_on", since),
  ]);
  const err = [goalRes, gbRes, gtRes, flowRes].find((r) => r.error)?.error;
  if (err) throw new Error(err.message);

  const balanceOf = new Map((gbRes.data ?? []).map((g) => [g.goal_id, g.balance]));
  const targetOf = new Map((gtRes.data ?? []).map((g) => [g.goal_id, g.target]));
  const flow = new Map<string, number>();
  const add = (id: string | null, n: number) => id && flow.set(id, (flow.get(id) ?? 0) + n);
  for (const t of flowRes.data ?? []) {
    if (t.kind === "saving" && t.account_id) add(t.goal_id, t.amount);
    else if (t.kind === "withdrawal") add(t.goal_id, -(t.principal ?? t.amount));
    else if (t.kind === "reallocation") {
      add(t.goal_id, -t.amount);
      add(t.to_goal_id, t.amount);
    }
  }

  const goals: GoalSummary[] = (goalRes.data ?? []).map((g) => {
    const balance = balanceOf.get(g.id) ?? 0;
    const target = targetOf.get(g.id) ?? null;
    const remaining = target ? Math.max(target - balance, 0) : 0;
    // A tempó: az elmúlt 90 nap (vagy a cél kora, ha fiatalabb) havi átlaga
    const ageDays = Math.max(daysBetween(g.created_at.slice(0, 10), today), 30);
    const paceMonthly = Math.max(Math.round(((flow.get(g.id) ?? 0) / Math.min(ageDays, 90)) * 30), 0);
    const done = target !== null && balance >= target;
    return {
      id: g.id,
      name: g.name,
      kind: g.kind as "simple" | "house",
      balance,
      target,
      pct: target ? Math.min(balance / target, 1) : 0,
      deadline: g.deadline,
      monthlyPlan: g.monthly_plan,
      planDate: done ? today : target && g.monthly_plan ? dateAfterMonths(today, remaining / g.monthly_plan) : null,
      paceDate: done ? today : target && paceMonthly > 0 ? dateAfterMonths(today, remaining / paceMonthly) : null,
      paceMonthly,
      createdAt: g.created_at,
    };
  });
  // A ház cél mindig elöl
  goals.sort((a, b) => Number(b.kind === "house") - Number(a.kind === "house"));
  return goals;
}

export async function loadSavings(ledgerId: string, startDay: number) {
  const supabase = await createClient();
  const today = todayIso();
  const period = periodFor(today, startDay);
  const [assetRes, monthRes, logRes, goals] = await Promise.all([
    supabase.rpc("asset_balances", { p_ledger_id: ledgerId, p_on: today }),
    supabase
      .from("transactions")
      .select("kind, amount, principal, account_id")
      .eq("ledger_id", ledgerId)
      .in("kind", ["saving", "withdrawal"])
      .gte("occurred_on", period.start)
      .lte("occurred_on", today),
    supabase
      .from("transactions")
      .select(
        "id, kind, amount, principal, occurred_on, account_id, note, asset:savings_assets(name), goal:goals!transactions_goal_id_fkey(name), to_goal:goals!transactions_to_goal_id_fkey(name)",
      )
      .eq("ledger_id", ledgerId)
      .in("kind", ["saving", "withdrawal", "reallocation"])
      .order("occurred_on", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(15),
    loadGoals(ledgerId),
  ]);
  const err = [assetRes, monthRes, logRes].find((r) => r.error)?.error;
  if (err) throw new Error(err.message);

  const assets = (assetRes.data ?? [])
    .map((a) => ({
      id: a.asset_id,
      name: a.name,
      kind: a.kind,
      maturity: a.maturity_date,
      balance: a.balance,
      earned: a.earned,
    }))
    .sort((a, b) => b.balance - a.balance);
  const total = assets.reduce((s, a) => s + a.balance, 0);
  const assigned = goals.reduce((s, g) => s + g.balance, 0);
  const general = total - assigned;

  let monthNet = 0;
  for (const t of monthRes.data ?? []) {
    if (t.kind === "saving" && t.account_id) monthNet += t.amount;
    else if (t.kind === "withdrawal") monthNet -= t.principal ?? t.amount;
  }

  const log = (logRes.data ?? []).map((t) => ({
    id: t.id,
    kind: t.kind as "saving" | "withdrawal" | "reallocation",
    amount: t.amount,
    principal: t.principal,
    date: t.occurred_on,
    opening: t.kind === "saving" && !t.account_id,
    asset: t.asset?.name ?? null,
    goal: t.goal?.name ?? null,
    toGoal: t.to_goal?.name ?? null,
    note: t.note,
  }));

  return { today, period, assets, goals, total, general, monthNet, log };
}

export async function loadHouse(ledgerId: string, goalId: string) {
  const supabase = await createClient();
  const [detRes, costRes] = await Promise.all([
    supabase.from("house_details").select("*").eq("goal_id", goalId).eq("ledger_id", ledgerId).maybeSingle(),
    supabase.from("house_costs").select("*").eq("goal_id", goalId).eq("ledger_id", ledgerId).order("position"),
  ]);
  if (detRes.error || costRes.error) throw new Error((detRes.error ?? costRes.error)!.message);
  const d = detRes.data;
  if (!d) return null;
  const costs = (costRes.data ?? []).map((c) => ({
    id: c.id,
    label: c.label,
    calc: c.calc as "fixed" | "percent_of_price",
    ratePct: c.rate_pct,
    amount: c.calc === "percent_of_price" ? Math.round((d.purchase_price * (c.rate_pct ?? 0)) / 100) : c.amount,
  }));
  const downPayment = Math.round((d.purchase_price * d.down_payment_pct) / 100);
  return {
    price: d.purchase_price,
    downPct: Number(d.down_payment_pct),
    loanYears: d.loan_years,
    loanRate: Number(d.loan_rate),
    downPayment,
    loan: d.purchase_price - downPayment,
    costs,
    costsTotal: costs.reduce((s, c) => s + c.amount, 0),
  };
}

/** A havi nettó bevétel becslése a hitel-kalkulátorhoz: a rendszeres bevételek havi összege. */
export async function monthlyIncome(ledgerId: string, startDay: number) {
  const supabase = await createClient();
  const p = periodFor(todayIso(), startDay);
  const { data } = await supabase.rpc("recurring_occurrences", { p_ledger_id: ledgerId, p_from: p.start, p_to: p.end });
  return (data ?? []).filter((o) => o.kind === "income").reduce((s, o) => s + o.amount, 0);
}

export type GoalEvent = {
  id: string;
  kind: "saving" | "withdrawal" | "reallocation";
  date: string;
  /** a célon mekkora változás (+ befizetés, − kivét) */
  delta: number;
  title: string;
  meta: string;
  /** szerkeszthető-e a rögzítő képernyőn (sima félretétel) */
  editable: boolean;
};

/** Egy cél teljes története: félretételek, kivételek, átcsoportosítások – a legújabb elöl. */
export async function loadGoalHistory(ledgerId: string, goalId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("transactions")
    .select(
      "id, kind, amount, principal, occurred_on, created_at, account_id, goal_id, to_goal_id, note, asset:savings_assets(name), account:accounts!transactions_account_id_fkey(name), goal:goals!transactions_goal_id_fkey(name), to_goal:goals!transactions_to_goal_id_fkey(name)",
    )
    .eq("ledger_id", ledgerId)
    .in("kind", ["saving", "withdrawal", "reallocation"])
    .or(`goal_id.eq.${goalId},to_goal_id.eq.${goalId}`)
    .order("occurred_on", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []).map((t): GoalEvent => {
    if (t.kind === "saving") {
      const opening = !t.account_id;
      return {
        id: t.id,
        kind: "saving",
        date: t.occurred_on,
        delta: t.amount,
        title: opening ? `Kezdő egyenleg · ${t.asset?.name ?? "?"}` : `Félretétel → ${t.asset?.name ?? "?"}`,
        meta: opening ? "induláskor felvéve" : `${t.account?.name ?? "számláról"}${t.note ? ` · ${t.note}` : ""}`,
        editable: !opening,
      };
    }
    if (t.kind === "withdrawal") {
      const principal = t.principal ?? t.amount;
      const gain = t.amount - principal;
      return {
        id: t.id,
        kind: "withdrawal",
        date: t.occurred_on,
        delta: -principal,
        title: `Kivétel ← ${t.asset?.name ?? "?"}`,
        meta: `${t.account?.name ?? ""}${gain > 0 ? ` · hozam +${gain.toLocaleString("hu-HU")} Ft` : ""}`,
        editable: false,
      };
    }
    const incoming = t.to_goal_id === goalId;
    return {
      id: t.id,
      kind: "reallocation",
      date: t.occurred_on,
      delta: incoming ? t.amount : -t.amount,
      title: "Átcsoportosítás",
      meta: incoming ? `${t.goal?.name ?? "Általános"} → ide` : `innen → ${t.to_goal?.name ?? "Általános"}`,
      editable: false,
    };
  });
}
