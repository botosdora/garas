"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireLedger } from "@/lib/session";
import { todayIso } from "@/lib/dates";
import { loadGoals } from "@/lib/savings";
import type { ActionState } from "@/components/forms";

const text = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const money = (f: FormData, k: string) => {
  const n = Number(text(f, k).replace(/\D/g, ""));
  return Number.isFinite(n) ? n : 0;
};
const date = (f: FormData, k: string) => {
  const v = text(f, k);
  return /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null;
};
const id = (f: FormData, k: string) => {
  const v = text(f, k);
  return /^[0-9a-f-]{36}$/i.test(v) ? v : null;
};
const MAX = 99_999_999_999;

function done(message: string, to?: string): ActionState {
  revalidatePath("/", "layout");
  return { done: message, to };
}

/** Az azonosító a saját kasszához tartozik-e. */
async function owns(table: "savings_assets" | "goals" | "accounts", rowId: string | null, ledgerId: string) {
  if (!rowId) return true;
  const supabase = await createClient();
  const { data } = await supabase.from(table).select("id").eq("id", rowId).eq("ledger_id", ledgerId).maybeSingle();
  return Boolean(data);
}

// --- Eszközök -----------------------------------------------------------------------

export async function createAsset(_p: ActionState, f: FormData): Promise<ActionState> {
  const { ledger } = await requireLedger();
  const name = text(f, "name").slice(0, 80);
  const kind = text(f, "kind");
  const opening = money(f, "opening");
  const goalId = id(f, "goal_id");
  if (!name) return { error: "Adj nevet neki (pl. PMÁP 2029)." };
  if (!["government_bond", "deposit", "cash", "other"].includes(kind)) return { error: "Válassz típust." };
  if (opening > MAX) return { error: "Túl nagy összeg." };
  if (!(await owns("goals", goalId, ledger.ledger_id))) return { error: "Ismeretlen cél." };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("savings_assets")
    .insert({ ledger_id: ledger.ledger_id, name, kind, maturity_date: date(f, "maturity") })
    .select("id")
    .single();
  if (error) return { error: "Nem sikerült menteni, próbáld újra." };
  if (opening > 0) {
    // Kezdő egyenleg: számla nélküli félretétel (nem vonódik le a folyószámláról)
    const { error: e2 } = await supabase.from("transactions").insert({
      ledger_id: ledger.ledger_id,
      kind: "saving",
      amount: opening,
      asset_id: data.id,
      goal_id: goalId,
      account_id: null,
      occurred_on: todayIso(),
      note: "Kezdő egyenleg",
    });
    if (e2) return { error: "Az eszköz elkészült, de a kezdő egyenleget nem sikerült menteni." };
  }
  return done("Eszköz felvéve", "/megtakaritasok");
}

export async function updateAsset(_p: ActionState, f: FormData): Promise<ActionState> {
  const { ledger } = await requireLedger();
  const assetId = id(f, "id");
  const name = text(f, "name").slice(0, 80);
  if (!assetId || !name) return { error: "Adj nevet neki." };
  const supabase = await createClient();
  const { error } = await supabase
    .from("savings_assets")
    .update({ name, maturity_date: date(f, "maturity"), note: text(f, "note").slice(0, 500) || null })
    .eq("id", assetId)
    .eq("ledger_id", ledger.ledger_id);
  if (error) return { error: "Nem sikerült menteni." };
  return done("Mentve");
}

export async function archiveAsset(_p: ActionState, f: FormData): Promise<ActionState> {
  const { ledger } = await requireLedger();
  const assetId = id(f, "id");
  const supabase = await createClient();
  const { data } = await supabase.rpc("asset_balances", { p_ledger_id: ledger.ledger_id });
  const bal = data?.find((a) => a.asset_id === assetId)?.balance ?? 0;
  if (bal !== 0) return { error: "Előbb vedd ki a rajta lévő pénzt (Kivétel), utána törölheted." };
  const { error } = await supabase
    .from("savings_assets")
    .update({ archived_at: new Date().toISOString() })
    .eq("id", assetId!)
    .eq("ledger_id", ledger.ledger_id);
  if (error) return { error: "Nem sikerült törölni." };
  return done("Eszköz törölve", "/megtakaritasok");
}

/** Kivétel: a kapott összeg a számlára megy, a tőkerész csökkenti az eszközt (és a célt). */
export async function withdraw(_p: ActionState, f: FormData): Promise<ActionState> {
  const { ledger } = await requireLedger();
  const assetId = id(f, "asset_id");
  const accountId = id(f, "account_id");
  const goalId = id(f, "goal_id");
  const received = money(f, "received");
  const principal = money(f, "principal") || received;
  const on = date(f, "date") ?? todayIso();
  if (!assetId || !accountId) return { error: "Hiányzó adat, frissítsd az oldalt." };
  if (received <= 0 || received > MAX) return { error: "Írd be, mennyit kaptál." };
  if (principal <= 0 || principal > MAX) return { error: "Írd be, mennyivel csökken az eszköz egyenlege." };
  if (on > todayIso()) return { error: "Jövőbeli dátum nem lehet." };
  const checks = await Promise.all([
    owns("savings_assets", assetId, ledger.ledger_id),
    owns("accounts", accountId, ledger.ledger_id),
    owns("goals", goalId, ledger.ledger_id),
  ]);
  if (checks.includes(false)) return { error: "Valami nem stimmel, frissítsd az oldalt." };

  const supabase = await createClient();
  const { data: bals } = await supabase.rpc("asset_balances", { p_ledger_id: ledger.ledger_id });
  const bal = bals?.find((a) => a.asset_id === assetId)?.balance ?? 0;
  if (principal > bal) return { error: `Az eszközön csak ${bal.toLocaleString("hu-HU")} Ft van.` };
  const goals = await loadGoals(ledger.ledger_id);
  if (goalId) {
    const goal = goals.find((g) => g.id === goalId);
    if (goal && principal > goal.balance)
      return { error: `A célon csak ${goal.balance.toLocaleString("hu-HU")} Ft van; válassz kevesebbet vagy másik célt.` };
  } else {
    const total = (bals ?? []).reduce((s, a) => s + a.balance, 0);
    const general = total - goals.reduce((s, g) => s + g.balance, 0);
    if (principal > general)
      return {
        error: `Az általános (célhoz nem rendelt) részen csak ${Math.max(general, 0).toLocaleString("hu-HU")} Ft van. Válaszd ki, melyik cél pénze volt.`,
      };
  }
  const { error } = await supabase.from("transactions").insert({
    ledger_id: ledger.ledger_id,
    kind: "withdrawal",
    amount: received,
    principal,
    asset_id: assetId,
    account_id: accountId,
    goal_id: goalId,
    occurred_on: on,
    note: text(f, "note").slice(0, 500) || null,
  });
  if (error) return { error: "Nem sikerült menteni, próbáld újra." };
  return done("Kivétel rögzítve", "/megtakaritasok");
}

// --- Célok ----------------------------------------------------------------------------

const SUGGESTED_COSTS: { label: string; calc: "fixed" | "percent_of_price"; amount: number; rate?: number }[] = [
  { label: "Illeték", calc: "percent_of_price", amount: 0, rate: 4 },
  { label: "Ügyvéd", calc: "percent_of_price", amount: 0, rate: 1 },
  { label: "Értékbecslés", calc: "fixed", amount: 60_000 },
  { label: "Földhivatali díj", calc: "fixed", amount: 6_600 },
  { label: "Költözés", calc: "fixed", amount: 200_000 },
  { label: "Felújítás, bútor", calc: "fixed", amount: 2_000_000 },
];

export async function createGoal(_p: ActionState, f: FormData): Promise<ActionState> {
  const { ledger } = await requireLedger();
  const kind = text(f, "kind") === "house" ? "house" : "simple";
  const name = text(f, "name").slice(0, 60) || (kind === "house" ? "Ház" : "");
  const plan = money(f, "monthly_plan");
  const target = money(f, "target");
  const price = money(f, "price");
  const downPct = Number(text(f, "down_pct").replace(",", "."));
  if (!name) return { error: "Adj nevet a célnak." };
  if (kind === "simple" && (target <= 0 || target > MAX)) return { error: "Add meg a célösszeget." };
  if (kind === "house" && (price <= 0 || price > MAX)) return { error: "Add meg a várható vételárat." };
  if (kind === "house" && !(downPct > 0 && downPct <= 100)) return { error: "Az önerő aránya 1 és 100% között legyen." };
  const supabase = await createClient();
  if (kind === "house") {
    const { data: existing } = await supabase
      .from("goals")
      .select("id")
      .eq("ledger_id", ledger.ledger_id)
      .eq("kind", "house")
      .is("archived_at", null)
      .limit(1);
    if (existing?.length) return { error: "Már van ház célod." };
  }
  const { data: pos } = await supabase
    .from("goals")
    .select("position")
    .eq("ledger_id", ledger.ledger_id)
    .order("position", { ascending: false })
    .limit(1);
  const { data, error } = await supabase
    .from("goals")
    .insert({
      ledger_id: ledger.ledger_id,
      kind,
      name,
      target_amount: kind === "simple" ? target : null,
      deadline: date(f, "deadline"),
      monthly_plan: plan || null,
      position: (pos?.[0]?.position ?? 0) + 1,
    })
    .select("id")
    .single();
  if (error) return { error: "Nem sikerült menteni, próbáld újra." };
  if (kind === "house") {
    const { error: e2 } = await supabase
      .from("house_details")
      .insert({ goal_id: data.id, ledger_id: ledger.ledger_id, purchase_price: price, down_payment_pct: downPct });
    if (e2) return { error: "A cél elkészült, de a ház adatait nem sikerült menteni." };
    await supabase.from("house_costs").insert(
      SUGGESTED_COSTS.map((c, i) => ({
        goal_id: data.id,
        ledger_id: ledger.ledger_id,
        label: c.label,
        calc: c.calc,
        amount: c.amount,
        rate_pct: c.rate ?? null,
        position: i,
      })),
    );
  }
  return done("Cél felvéve", `/megtakaritasok/cel/${data.id}`);
}

export async function updateGoal(_p: ActionState, f: FormData): Promise<ActionState> {
  const { ledger } = await requireLedger();
  const goalId = id(f, "id");
  const name = text(f, "name").slice(0, 60);
  const isHouse = text(f, "kind") === "house";
  const target = money(f, "target");
  if (!goalId || !name) return { error: "Adj nevet a célnak." };
  if (!isHouse && target <= 0) return { error: "Add meg a célösszeget." };
  const supabase = await createClient();
  const { error } = await supabase
    .from("goals")
    .update({
      name,
      ...(isHouse ? {} : { target_amount: target }),
      deadline: date(f, "deadline"),
      monthly_plan: money(f, "monthly_plan") || null,
    })
    .eq("id", goalId)
    .eq("ledger_id", ledger.ledger_id);
  if (error) return { error: "Nem sikerült menteni." };
  return done("Mentve");
}

export async function archiveGoal(_p: ActionState, f: FormData): Promise<ActionState> {
  const { ledger } = await requireLedger();
  const goalId = id(f, "id");
  const supabase = await createClient();
  // A célon lévő pénz nem vész el: archiválás után az „általános” részbe kerül.
  const { error } = await supabase
    .from("goals")
    .update({ archived_at: new Date().toISOString() })
    .eq("id", goalId!)
    .eq("ledger_id", ledger.ledger_id);
  if (error) return { error: "Nem sikerült törölni." };
  return done("Cél törölve", "/megtakaritasok");
}

/** Átcsoportosítás célok között (üres = általános megtakarítás); pénz nem mozdul. */
export async function reallocate(_p: ActionState, f: FormData): Promise<ActionState> {
  const { ledger } = await requireLedger();
  const from = id(f, "from");
  const to = id(f, "to");
  const amount = money(f, "amount");
  if (from === to) return { error: "A honnan és a hová legyen különböző." };
  if (amount <= 0 || amount > MAX) return { error: "Add meg az összeget." };
  const goals = await loadGoals(ledger.ledger_id);
  if ((from && !goals.some((g) => g.id === from)) || (to && !goals.some((g) => g.id === to)))
    return { error: "Ismeretlen cél, frissítsd az oldalt." };
  const supabase = await createClient();
  let available: number;
  if (from) available = goals.find((g) => g.id === from)!.balance;
  else {
    const { data } = await supabase.rpc("asset_balances", { p_ledger_id: ledger.ledger_id });
    const total = (data ?? []).reduce((s, a) => s + a.balance, 0);
    available = total - goals.reduce((s, g) => s + g.balance, 0);
  }
  if (amount > available) return { error: `Itt csak ${available.toLocaleString("hu-HU")} Ft van.` };
  const { error } = await supabase.from("transactions").insert({
    ledger_id: ledger.ledger_id,
    kind: "reallocation",
    amount,
    goal_id: from,
    to_goal_id: to,
    occurred_on: todayIso(),
  });
  if (error) return { error: "Nem sikerült menteni, próbáld újra." };
  return done("Átcsoportosítva", text(f, "back") === "cel" && to ? `/megtakaritasok/cel/${to}` : "/megtakaritasok");
}

// --- Ház -------------------------------------------------------------------------------

async function ownsHouse(goalId: string | null, ledgerId: string) {
  if (!goalId) return false;
  const supabase = await createClient();
  const { data } = await supabase
    .from("house_details")
    .select("goal_id")
    .eq("goal_id", goalId)
    .eq("ledger_id", ledgerId)
    .maybeSingle();
  return Boolean(data);
}

export async function updateHouse(_p: ActionState, f: FormData): Promise<ActionState> {
  const { ledger } = await requireLedger();
  const goalId = id(f, "goal_id");
  const price = money(f, "price");
  const downPct = Number(text(f, "down_pct").replace(",", "."));
  if (!(await ownsHouse(goalId, ledger.ledger_id))) return { error: "Ismeretlen cél." };
  if (price <= 0 || price > MAX) return { error: "Add meg a vételárat." };
  if (!(downPct > 0 && downPct <= 100)) return { error: "Az önerő aránya 1 és 100% között legyen." };
  const supabase = await createClient();
  const { error } = await supabase
    .from("house_details")
    .update({ purchase_price: price, down_payment_pct: downPct })
    .eq("goal_id", goalId!)
    .eq("ledger_id", ledger.ledger_id);
  if (error) return { error: "Nem sikerült menteni." };
  return done("Mentve", `/megtakaritasok/cel/${goalId}`);
}

/** A hitel-kalkulátor választásait megjegyezzük (űrlap nélkül hívható). */
export async function saveLoanChoice(goalId: string, years: number, rate: number) {
  const { ledger } = await requireLedger();
  if (!(await ownsHouse(goalId, ledger.ledger_id))) return;
  if (!(years >= 1 && years <= 40 && rate >= 0 && rate < 50)) return;
  const supabase = await createClient();
  await supabase
    .from("house_details")
    .update({ loan_years: years, loan_rate: rate })
    .eq("goal_id", goalId)
    .eq("ledger_id", ledger.ledger_id);
}

export async function saveHouseCost(_p: ActionState, f: FormData): Promise<ActionState> {
  const { ledger } = await requireLedger();
  const goalId = id(f, "goal_id");
  const costId = id(f, "id");
  const label = text(f, "label").slice(0, 60);
  const calc = text(f, "calc") === "percent_of_price" ? "percent_of_price" : "fixed";
  const rate = Number(text(f, "rate").replace(",", "."));
  const amount = money(f, "amount");
  if (!(await ownsHouse(goalId, ledger.ledger_id))) return { error: "Ismeretlen cél." };
  if (!label) return { error: "Adj nevet a tételnek." };
  if (calc === "percent_of_price" && !(rate >= 0 && rate < 100)) return { error: "A százalék 0 és 100 között legyen." };
  if (amount > MAX) return { error: "Túl nagy összeg." };
  const supabase = await createClient();
  const row = {
    label,
    calc,
    rate_pct: calc === "percent_of_price" ? rate : null,
    amount: calc === "percent_of_price" ? 0 : amount,
  };
  let error;
  if (costId) {
    ({ error } = await supabase.from("house_costs").update(row).eq("id", costId).eq("ledger_id", ledger.ledger_id));
  } else {
    const { data: last } = await supabase
      .from("house_costs")
      .select("position")
      .eq("goal_id", goalId!)
      .order("position", { ascending: false })
      .limit(1);
    ({ error } = await supabase
      .from("house_costs")
      .insert({ ...row, goal_id: goalId!, ledger_id: ledger.ledger_id, position: (last?.[0]?.position ?? 0) + 1 }));
  }
  if (error) return { error: "Nem sikerült menteni." };
  return done("Mentve", `/megtakaritasok/cel/${goalId}`);
}

export async function deleteHouseCost(_p: ActionState, f: FormData): Promise<ActionState> {
  const { ledger } = await requireLedger();
  const goalId = id(f, "goal_id");
  const costId = id(f, "id");
  if (!costId) return { error: "Ismeretlen tétel." };
  const supabase = await createClient();
  const { error } = await supabase.from("house_costs").delete().eq("id", costId).eq("ledger_id", ledger.ledger_id);
  if (error) return { error: "Nem sikerült törölni." };
  return done("Tétel törölve", `/megtakaritasok/cel/${goalId}`);
}

/** A javasolt lista azon tételeit veszi fel, amelyek még nincsenek meg. */
export async function addSuggestedCosts(_p: ActionState, f: FormData): Promise<ActionState> {
  const { ledger } = await requireLedger();
  const goalId = id(f, "goal_id");
  if (!(await ownsHouse(goalId, ledger.ledger_id))) return { error: "Ismeretlen cél." };
  const supabase = await createClient();
  const { data: have } = await supabase.from("house_costs").select("label, position").eq("goal_id", goalId!);
  const names = new Set((have ?? []).map((c) => c.label.toLowerCase()));
  const start = Math.max(0, ...(have ?? []).map((c) => c.position)) + 1;
  const missing = SUGGESTED_COSTS.filter((c) => !names.has(c.label.toLowerCase()));
  if (missing.length === 0) return { error: "A javasolt tételek mind megvannak már." };
  const { error } = await supabase.from("house_costs").insert(
    missing.map((c, i) => ({
      goal_id: goalId!,
      ledger_id: ledger.ledger_id,
      label: c.label,
      calc: c.calc,
      amount: c.amount,
      rate_pct: c.rate ?? null,
      position: start + i,
    })),
  );
  if (error) return { error: "Nem sikerült menteni." };
  return done(`${missing.length} tétel hozzáadva`, `/megtakaritasok/cel/${goalId}`);
}
