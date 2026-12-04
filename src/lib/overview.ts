import "server-only";
import { createClient } from "@/lib/supabase/server";
import { periodFor, todayIso } from "@/lib/dates";
import { recentMonthEnds } from "@/lib/wealth";

// A főoldal számai egy lekérdezés-csomagból.

export type BudgetView = {
  categoryId: string;
  name: string;
  parentName: string | null;
  amount: number;
  spent: number;
  pct: number;
  note: string | null;
};

export type GoalView = {
  id: string;
  name: string;
  kind: string;
  balance: number;
  target: number | null;
  pct: number;
  deadline: string | null;
};

export async function loadOverview(ledgerId: string, startDay: number) {
  const supabase = await createClient();
  const today = todayIso();
  const period = periodFor(today, startDay);

  const [txRes, recRes, catRes, budRes, accRes, assetRes, goalRes, gbRes, gtRes, snapRes] = await Promise.all([
    supabase
      .from("transactions")
      .select("kind, amount, category_id, occurred_on, account_id")
      .eq("ledger_id", ledgerId)
      .gte("occurred_on", period.start)
      .lte("occurred_on", period.end),
    supabase.rpc("recurring_occurrences", { p_ledger_id: ledgerId, p_from: period.start, p_to: period.end }),
    supabase.from("categories").select("id, parent_id, name, kind, position").eq("ledger_id", ledgerId),
    supabase
      .from("budgets")
      .select("category_id, amount, valid_from")
      .eq("ledger_id", ledgerId)
      .lte("valid_from", period.end)
      .order("valid_from", { ascending: false }),
    supabase.rpc("account_balances", { p_ledger_id: ledgerId, p_on: today }),
    supabase.rpc("asset_balances", { p_ledger_id: ledgerId, p_on: today }),
    supabase
      .from("goals")
      .select("id, name, kind, monthly_plan, deadline, position, achieved_at")
      .eq("ledger_id", ledgerId)
      .is("archived_at", null)
      .order("position"),
    supabase.rpc("goal_balances", { p_ledger_id: ledgerId }),
    supabase.rpc("goal_targets", { p_ledger_id: ledgerId }),
    // A görbe pontjai: az előző hónapok végi vagyon, a tételekből visszaszámolva
    recentMonthEnds(ledgerId, startDay, 4),
  ]);

  const firstError = [txRes, recRes, catRes, budRes, accRes, assetRes, goalRes, gbRes, gtRes].find(
    (r) => r.error,
  )?.error;
  if (firstError) throw new Error(firstError.message);

  const txs = txRes.data ?? [];
  const occurrences = recRes.data ?? [];
  const categories = catRes.data ?? [];
  const goals = goalRes.data ?? [];

  // --- A hónap pénzmozgásai -----------------------------------------------------
  let income = 0;
  let spentSoFar = 0;
  let upcomingRecurring = 0;
  let upcomingIncome = 0;
  let savedGross = 0;
  let withdrawn = 0;
  let recurringExpenseTotal = 0;
  const spentByCategory = new Map<string, number>();
  const addSpent = (categoryId: string | null, amount: number) => {
    if (!categoryId) return;
    spentByCategory.set(categoryId, (spentByCategory.get(categoryId) ?? 0) + amount);
  };

  for (const t of txs) {
    if (t.kind === "income") income += t.amount;
    else if (t.kind === "expense") {
      spentSoFar += t.amount;
      addSpent(t.category_id, t.amount);
    } else if (t.kind === "saving" && t.account_id) savedGross += t.amount; // számla nélküli = kezdő egyenleg
    else if (t.kind === "withdrawal") withdrawn += t.amount; // a kivett pénz visszakerül a szabad pénzbe
  }

  const upcoming: { name: string; kind: string; amount: number; occursOn: string }[] = [];
  for (const o of occurrences) {
    if (o.kind === "income") {
      income += o.amount;
      if (o.occurs_on > today) upcomingIncome += o.amount;
    } else {
      recurringExpenseTotal += o.amount;
      addSpent(o.category_id, o.amount); // a keretbe a rendszeres kiadás is beleszámít
      if (o.occurs_on <= today) spentSoFar += o.amount;
      else upcomingRecurring += o.amount;
    }
    if (o.occurs_on > today) upcoming.push({ name: o.name, kind: o.kind, amount: o.amount, occursOn: o.occurs_on });
  }
  upcoming.sort((a, b) => a.occursOn.localeCompare(b.occursOn));

  const plannedSaving = goals
    .filter((g) => !g.achieved_at)
    .reduce((sum, g) => sum + (g.monthly_plan ?? 0), 0);
  // A hónap nettó félretétele: félretett mínusz kivett (ha visszavetted, nem számít félretettnek)
  const savedNet = savedGross - withdrawn;
  const saved = Math.max(savedNet, 0);
  const savingStillPlanned = Math.max(plannedSaving - saved, 0);

  // Szabadon költhető a hónap végéig = a szabad pénz most (folyószámla + pénztárca)
  // + a hónapban még beérkező rendszeres bevétel − a még hátralévő rendszeres kiadások
  // − a célok havi tervéből még be nem tett rész. Így a korábbról maradt pénz is számít.
  const freeNow = (accRes.data ?? []).reduce((sum, a) => sum + a.balance, 0);
  const available = freeNow + upcomingIncome - upcomingRecurring - savingStillPlanned;
  const daysLeft = period.length - period.dayNo + 1;
  const elapsed = period.dayNo / period.length;

  // A nem rendszeres költés tempója a rá jutó pénzhez képest
  const variableBudget = income - plannedSaving - recurringExpenseTotal;
  const variableSpent = spentSoFar - (recurringExpenseTotal - upcomingRecurring);
  const pace = variableBudget > 0 ? variableSpent / variableBudget : variableSpent > 0 ? 1 : 0;
  const status: "ok" | "watch" | "over" =
    available < 0 ? "over" : pace > elapsed + 0.05 ? "watch" : "ok";

  // --- Keretek ------------------------------------------------------------------
  const byId = new Map(categories.map((c) => [c.id, c]));
  const childrenOf = new Map<string, string[]>();
  for (const c of categories) {
    if (c.parent_id) childrenOf.set(c.parent_id, [...(childrenOf.get(c.parent_id) ?? []), c.id]);
  }
  const currentBudget = new Map<string, number>();
  for (const b of budRes.data ?? []) {
    if (!currentBudget.has(b.category_id)) currentBudget.set(b.category_id, b.amount); // a legfrissebb érvényes
  }
  const budgets: BudgetView[] = [];
  for (const [categoryId, amount] of currentBudget) {
    const cat = byId.get(categoryId);
    if (!cat || amount <= 0) continue;
    const ids = [categoryId, ...(childrenOf.get(categoryId) ?? [])];
    const spent = ids.reduce((s, id) => s + (spentByCategory.get(id) ?? 0), 0);
    const pct = spent / amount;
    const parent = cat.parent_id ? byId.get(cat.parent_id) : null;
    let note: string | null = null;
    if (pct >= 1) note = "Elfogyott";
    else if (pct > elapsed + 0.05) note = "Gyorsabban fogy, mint a hónap";
    else if (parent) note = `Az ${parent.name} kereten belül`;
    budgets.push({ categoryId, name: cat.name, parentName: parent?.name ?? null, amount, spent, pct, note });
  }
  budgets.sort((a, b) => b.pct - a.pct);

  // --- Vagyon -------------------------------------------------------------------
  const accounts = accRes.data ?? [];
  const assets = assetRes.data ?? [];
  const free = accounts.reduce((s, a) => s + a.balance, 0);
  const savedTotal = assets.reduce((s, a) => s + a.balance, 0);
  const netWorth = free + savedTotal;
  const snapshots = snapRes;
  const previous = snapshots.at(-1)?.total ?? null;

  const ASSET_KIND: Record<string, string> = {
    government_bond: "Állampapír",
    deposit: "Bankbetét",
    cash: "Félretett készpénz",
    other: "Egyéb megtakarítás",
  };
  const breakdownMap = new Map<string, number>();
  for (const a of assets) {
    const label = ASSET_KIND[a.kind] ?? "Egyéb";
    breakdownMap.set(label, (breakdownMap.get(label) ?? 0) + a.balance);
  }
  for (const a of accounts) breakdownMap.set(a.name, (breakdownMap.get(a.name) ?? 0) + a.balance);
  const breakdown = [...breakdownMap].map(([label, amount]) => ({ label, amount })).filter((b) => b.amount !== 0);

  // --- Célok ----------------------------------------------------------------------
  const balanceOf = new Map((gbRes.data ?? []).map((g) => [g.goal_id, g.balance]));
  const targetOf = new Map((gtRes.data ?? []).map((g) => [g.goal_id, g.target]));
  const goalViews: GoalView[] = goals.map((g) => {
    const balance = balanceOf.get(g.id) ?? 0;
    const target = targetOf.get(g.id) ?? null;
    return {
      id: g.id,
      name: g.name,
      kind: g.kind,
      balance,
      target,
      pct: target ? Math.min(balance / target, 1) : 0,
      deadline: g.deadline,
    };
  });
  goalViews.sort((a, b) => (a.kind === "house" ? -1 : 0) - (b.kind === "house" ? -1 : 0));

  return {
    today,
    period,
    month: {
      income,
      spentSoFar,
      upcomingRecurring,
      upcomingIncome,
      saved,
      plannedSaving,
      savingStillPlanned,
      recurringExpenseTotal,
      freeNow,
      accounts: (accRes.data ?? []).map((a) => ({ name: a.name, balance: a.balance })),
      available,
      daysLeft,
      elapsed,
      status,
    },
    upcoming,
    budgets,
    wealth: { free, saved: savedTotal, total: netWorth, previous, snapshots, breakdown },
    goals: goalViews,
  };
}
