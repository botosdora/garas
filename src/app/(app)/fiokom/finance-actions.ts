"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getUser, requireLedger } from "@/lib/session";
import { periodFor, todayIso } from "@/lib/dates";
import { ICON_NAMES } from "@/components/CategoryIcon";
import type { ActionState } from "@/components/forms";

const text = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const money = (f: FormData, k: string) => Number(text(f, k).replace(/\D/g, "") || 0);
const uuid = (f: FormData, k: string) => {
  const v = text(f, k);
  return /^[0-9a-f-]{36}$/i.test(v) ? v : null;
};
const MAX = 99_999_999_999;

function done(message: string, to?: string): ActionState {
  revalidatePath("/", "layout");
  return { done: message, to };
}

async function owns(table: "categories" | "accounts" | "recurring_items", id: string | null, ledgerId: string) {
  if (!id) return true;
  const supabase = await createClient();
  const { data } = await supabase.from(table).select("id").eq("id", id).eq("ledger_id", ledgerId).maybeSingle();
  return Boolean(data);
}

// --- Rendszeres tételek ------------------------------------------------------------------

export async function createRecurring(_p: ActionState, f: FormData): Promise<ActionState> {
  const { ledger } = await requireLedger();
  const kind = text(f, "kind") === "income" ? "income" : "expense";
  const name = text(f, "name").slice(0, 60);
  const amount = money(f, "amount");
  const day = Number(text(f, "day"));
  const categoryId = uuid(f, "category_id");
  const accountId = uuid(f, "account_id");
  if (!name) return { error: "Adj nevet neki (pl. Fizetés, Albérlet)." };
  if (amount <= 0 || amount > MAX) return { error: "Add meg az összeget." };
  if (!(day >= 1 && day <= 31)) return { error: "A nap 1 és 31 között legyen." };
  const checks = await Promise.all([owns("categories", categoryId, ledger.ledger_id), owns("accounts", accountId, ledger.ledger_id)]);
  if (checks.includes(false)) return { error: "Valami nem stimmel, frissítsd az oldalt." };

  // „Már ebben a hónapban”: a pénzügyi hónap elejétől; különben a következőtől
  const period = periodFor(todayIso(), ledger.month_start_day);
  const startsOn = text(f, "start") === "next" ? (await nextPeriodStart(period.end)) : period.start;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("recurring_items")
    .insert({
      ledger_id: ledger.ledger_id,
      kind,
      name,
      category_id: categoryId,
      account_id: accountId,
      day_of_month: day,
      starts_on: startsOn,
    })
    .select("id")
    .single();
  if (error) return { error: "Nem sikerült menteni, próbáld újra." };
  const { error: e2 } = await supabase
    .from("recurring_amounts")
    .insert({ recurring_id: data.id, ledger_id: ledger.ledger_id, amount, valid_from: startsOn });
  if (e2) return { error: "A tétel elkészült, de az összeget nem sikerült menteni." };
  return done(kind === "income" ? "Rendszeres bevétel felvéve" : "Rendszeres kiadás felvéve", "/fiokom/rendszeres");
}

async function nextPeriodStart(periodEnd: string) {
  const d = new Date(`${periodEnd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

export async function updateRecurring(_p: ActionState, f: FormData): Promise<ActionState> {
  const { ledger } = await requireLedger();
  const id = uuid(f, "id");
  const name = text(f, "name").slice(0, 60);
  const day = Number(text(f, "day"));
  const categoryId = uuid(f, "category_id");
  const accountId = uuid(f, "account_id");
  const amount = money(f, "amount");
  const mode = text(f, "mode"); // "from_now" | "always"
  if (!id || !(await owns("recurring_items", id, ledger.ledger_id))) return { error: "Ismeretlen tétel." };
  if (!name) return { error: "Adj nevet neki." };
  if (!(day >= 1 && day <= 31)) return { error: "A nap 1 és 31 között legyen." };
  if (amount <= 0 || amount > MAX) return { error: "Add meg az összeget." };
  const checks = await Promise.all([owns("categories", categoryId, ledger.ledger_id), owns("accounts", accountId, ledger.ledger_id)]);
  if (checks.includes(false)) return { error: "Valami nem stimmel, frissítsd az oldalt." };

  const supabase = await createClient();
  const { data: item, error } = await supabase
    .from("recurring_items")
    .update({ name, day_of_month: day, category_id: categoryId, account_id: accountId })
    .eq("id", id)
    .eq("ledger_id", ledger.ledger_id)
    .select("starts_on")
    .single();
  if (error) return { error: "Nem sikerült menteni." };

  // Összeg: csak ha változott
  const today = todayIso();
  const { data: amounts } = await supabase
    .from("recurring_amounts")
    .select("amount, valid_from")
    .eq("recurring_id", id)
    .order("valid_from", { ascending: false });
  const current = (amounts ?? []).find((a) => a.valid_from <= today) ?? amounts?.at(-1);
  if (current?.amount !== amount) {
    if (mode === "always") {
      await supabase.from("recurring_amounts").delete().eq("recurring_id", id);
      await supabase
        .from("recurring_amounts")
        .insert({ recurring_id: id, ledger_id: ledger.ledger_id, amount, valid_from: item.starts_on });
    } else {
      // Csak mostantól: a ma esedékes vagy későbbi alkalmak az új összeggel
      const from = today > item.starts_on ? today : item.starts_on;
      await supabase.from("recurring_amounts").delete().eq("recurring_id", id).gt("valid_from", from);
      const { error: e2 } = await supabase
        .from("recurring_amounts")
        .upsert(
          { recurring_id: id, ledger_id: ledger.ledger_id, amount, valid_from: from },
          { onConflict: "recurring_id,valid_from" },
        );
      if (e2) return { error: "Az összeget nem sikerült menteni." };
    }
  }
  return done("Mentve", "/fiokom/rendszeres");
}

export async function toggleSkip(_p: ActionState, f: FormData): Promise<ActionState> {
  const { ledger } = await requireLedger();
  const id = uuid(f, "id");
  const month = text(f, "month");
  if (!id || !/^\d{4}-\d{2}-01$/.test(month) || !(await owns("recurring_items", id, ledger.ledger_id)))
    return { error: "Ismeretlen tétel." };
  const supabase = await createClient();
  if (text(f, "skip") === "1") {
    const { error } = await supabase
      .from("recurring_skips")
      .upsert({ recurring_id: id, ledger_id: ledger.ledger_id, month }, { onConflict: "recurring_id,month" });
    if (error) return { error: "Nem sikerült menteni." };
    return done("Ebben a hónapban kihagyva");
  }
  await supabase.from("recurring_skips").delete().eq("recurring_id", id).eq("month", month);
  return done("Visszaállítva");
}

/** Megszüntetés: mostantól nem jelenik meg, a korábbi hónapok megmaradnak. */
export async function endRecurring(_p: ActionState, f: FormData): Promise<ActionState> {
  const { ledger } = await requireLedger();
  const id = uuid(f, "id");
  if (!id) return { error: "Ismeretlen tétel." };
  const supabase = await createClient();
  const { data: item } = await supabase
    .from("recurring_items")
    .select("starts_on")
    .eq("id", id)
    .eq("ledger_id", ledger.ledger_id)
    .maybeSingle();
  if (!item) return { error: "Ismeretlen tétel." };
  const today = todayIso();
  if (item.starts_on > today) {
    // Még el sem indult: törölhető
    await supabase.from("recurring_items").delete().eq("id", id).eq("ledger_id", ledger.ledger_id);
  } else {
    // A mai nap előtti utolsó nap a vége, így a ma esedékes alkalom már nem jelenik meg
    const d = new Date(`${today}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() - 1);
    const end = d.toISOString().slice(0, 10);
    await supabase
      .from("recurring_items")
      .update({ ends_on: end < item.starts_on ? item.starts_on : end })
      .eq("id", id)
      .eq("ledger_id", ledger.ledger_id);
  }
  return done("Megszüntetve", "/fiokom/rendszeres");
}

// --- Kategóriák és keretek ---------------------------------------------------------------

export async function saveCategory(_p: ActionState, f: FormData): Promise<ActionState> {
  const { ledger } = await requireLedger();
  const id = uuid(f, "id");
  const parentId = uuid(f, "parent_id");
  const name = text(f, "name").slice(0, 40);
  const icon = text(f, "icon");
  const kind = text(f, "kind") === "income" ? "income" : "expense";
  if (!name) return { error: "Adj nevet a kategóriának." };
  if (icon && !ICON_NAMES.includes(icon)) return { error: "Ismeretlen ikon." };
  const supabase = await createClient();
  if (id) {
    if (!(await owns("categories", id, ledger.ledger_id))) return { error: "Ismeretlen kategória." };
    const { error } = await supabase
      .from("categories")
      .update({ name, ...(icon ? { icon } : {}) })
      .eq("id", id)
      .eq("ledger_id", ledger.ledger_id);
    if (error) return { error: "Nem sikerült menteni." };
    return done("Mentve");
  }
  let parentKind = kind;
  if (parentId) {
    const { data: parent } = await supabase
      .from("categories")
      .select("kind, parent_id")
      .eq("id", parentId)
      .eq("ledger_id", ledger.ledger_id)
      .maybeSingle();
    if (!parent || parent.parent_id) return { error: "Alkategória csak főkategória alá kerülhet." };
    parentKind = parent.kind as "expense" | "income";
  }
  const { data: last } = await supabase
    .from("categories")
    .select("position")
    .eq("ledger_id", ledger.ledger_id)
    .order("position", { ascending: false })
    .limit(1);
  const { data, error } = await supabase
    .from("categories")
    .insert({
      ledger_id: ledger.ledger_id,
      parent_id: parentId,
      kind: parentKind,
      name,
      icon: parentId ? null : icon || "dots",
      position: (last?.[0]?.position ?? 0) + 1,
    })
    .select("id")
    .single();
  if (error) return { error: "Nem sikerült menteni." };
  return done("Kategória felvéve", `/fiokom/kategoriak/${parentId ?? data.id}`);
}

/** Törlés = archiválás: a régi tételek megtartják a kategóriájukat, új tételnél már nem látszik. */
export async function archiveCategory(_p: ActionState, f: FormData): Promise<ActionState> {
  const { ledger } = await requireLedger();
  const id = uuid(f, "id");
  if (!id || !(await owns("categories", id, ledger.ledger_id))) return { error: "Ismeretlen kategória." };
  const supabase = await createClient();
  const { data: cat } = await supabase.from("categories").select("parent_id, kind").eq("id", id).single();
  const now = new Date().toISOString();
  const { error } = await supabase
    .from("categories")
    .update({ archived_at: now })
    .or(`id.eq.${id},parent_id.eq.${id}`)
    .eq("ledger_id", ledger.ledger_id);
  if (error) return { error: "Nem sikerült törölni." };
  return done(
    "Kategória törölve",
    cat?.parent_id ? `/fiokom/kategoriak/${cat.parent_id}` : `/fiokom/kategoriak${cat?.kind === "income" ? "?tipus=bevetel" : ""}`,
  );
}

/** Havi keret: „csak mostantól” az e havi hónaptól, „minden hónapra” visszamenőleg is. 0 = nincs keret. */
export async function saveBudget(_p: ActionState, f: FormData): Promise<ActionState> {
  const { ledger } = await requireLedger();
  const categoryId = uuid(f, "category_id");
  const amount = money(f, "amount");
  const mode = text(f, "mode");
  if (!categoryId || !(await owns("categories", categoryId, ledger.ledger_id))) return { error: "Ismeretlen kategória." };
  if (amount > MAX) return { error: "Túl nagy összeg." };
  const supabase = await createClient();
  const period = periodFor(todayIso(), ledger.month_start_day);
  if (mode === "always") {
    await supabase.from("budgets").delete().eq("category_id", categoryId).eq("ledger_id", ledger.ledger_id);
    if (amount > 0) {
      const { error } = await supabase
        .from("budgets")
        .insert({ ledger_id: ledger.ledger_id, category_id: categoryId, amount, valid_from: "2000-01-01" });
      if (error) return { error: "Nem sikerült menteni." };
    }
  } else {
    await supabase
      .from("budgets")
      .delete()
      .eq("category_id", categoryId)
      .eq("ledger_id", ledger.ledger_id)
      .gt("valid_from", period.start);
    const { error } = await supabase
      .from("budgets")
      .upsert(
        { ledger_id: ledger.ledger_id, category_id: categoryId, amount, valid_from: period.start },
        { onConflict: "category_id,valid_from" },
      );
    if (error) return { error: "Nem sikerült menteni." };
  }
  return done(amount > 0 ? "Keret mentve" : "Keret törölve");
}

// --- Egyéb beállítások ------------------------------------------------------------------

export async function saveMonthStart(_p: ActionState, f: FormData): Promise<ActionState> {
  const { ledger } = await requireLedger();
  const day = Number(text(f, "day"));
  if (!(day >= 1 && day <= 28)) return { error: "1 és 28 közötti napot válassz." };
  const supabase = await createClient();
  const { error } = await supabase.from("ledgers").update({ month_start_day: day }).eq("id", ledger.ledger_id);
  if (error) return { error: "Nem sikerült menteni." };
  return done("Mentve", "/fiokom");
}

export async function saveName(_p: ActionState, f: FormData): Promise<ActionState> {
  const user = await getUser();
  if (!user) return { error: "Lépj be újra." };
  const name = text(f, "full_name").slice(0, 60);
  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update({ full_name: name || null }).eq("id", user.id);
  if (error) return { error: "Nem sikerült menteni." };
  return done("Mentve", "/fiokom");
}
