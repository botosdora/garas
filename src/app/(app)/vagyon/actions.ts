"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireLedger } from "@/lib/session";
import { todayIso } from "@/lib/dates";
import type { ActionState } from "@/components/forms";

/**
 * Egyeztetés: beírod a számla valós egyenlegét, az eltérés „egyeztetés” tételként rögzül
 * (a vagyont igazítja, de nem számít bevételnek vagy kiadásnak).
 */
export async function reconcile(_p: ActionState, f: FormData): Promise<ActionState> {
  const { ledger } = await requireLedger();
  const accountId = String(f.get("account_id") ?? "");
  const raw = String(f.get("actual") ?? "").replace(/\D/g, "");
  if (!raw) return { error: "Írd be, mennyi van most valójában." };
  const actual = Number(raw);
  const negative = f.get("negative") === "on";
  const target = negative ? -actual : actual;

  const supabase = await createClient();
  const { data } = await supabase.rpc("account_balances", { p_ledger_id: ledger.ledger_id, p_on: todayIso() });
  const account = data?.find((a) => a.account_id === accountId);
  if (!account) return { error: "Ismeretlen számla, frissítsd az oldalt." };
  const diff = target - account.balance;
  if (diff === 0) return { done: "Egyezik, nincs teendő" };

  const { error } = await supabase.from("transactions").insert({
    ledger_id: ledger.ledger_id,
    kind: "adjustment",
    amount: Math.abs(diff),
    signed_amount: diff,
    account_id: accountId,
    occurred_on: todayIso(),
    note: "Egyeztetés",
  });
  if (error) return { error: "Nem sikerült menteni, próbáld újra." };
  revalidatePath("/", "layout");
  return { done: `Egyeztetve (${diff > 0 ? "+" : "−"}${Math.abs(diff).toLocaleString("hu-HU")} Ft)` };
}

/** Átvezetés két számla között (pl. készpénzfelvétel). A vagyont nem változtatja. */
export async function transfer(_p: ActionState, f: FormData): Promise<ActionState> {
  const { ledger } = await requireLedger();
  const from = String(f.get("from") ?? "");
  const to = String(f.get("to") ?? "");
  const amount = Number(String(f.get("amount") ?? "").replace(/\D/g, "") || 0);
  const on = String(f.get("date") ?? "");
  if (!from || !to || from === to) return { error: "Válassz két különböző számlát." };
  if (amount <= 0 || amount > 99_999_999_999) return { error: "Add meg az összeget." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(on) || on > todayIso()) return { error: "Hibás dátum." };
  const supabase = await createClient();
  const { data: accs } = await supabase.from("accounts").select("id").eq("ledger_id", ledger.ledger_id).in("id", [from, to]);
  if ((accs ?? []).length !== 2) return { error: "Ismeretlen számla, frissítsd az oldalt." };
  const { error } = await supabase.from("transactions").insert({
    ledger_id: ledger.ledger_id,
    kind: "transfer",
    amount,
    account_id: from,
    to_account_id: to,
    occurred_on: on,
    note: String(f.get("note") ?? "").trim().slice(0, 200) || null,
  });
  if (error) return { error: "Nem sikerült menteni, próbáld újra." };
  revalidatePath("/", "layout");
  return { done: "Átvezetés rögzítve" };
}

export async function deleteTransfer(_p: ActionState, f: FormData): Promise<ActionState> {
  const { ledger } = await requireLedger();
  const id = String(f.get("id") ?? "");
  const supabase = await createClient();
  const { error } = await supabase.from("transactions").delete().eq("id", id).eq("ledger_id", ledger.ledger_id).eq("kind", "transfer");
  if (error) return { error: "Nem sikerült törölni." };
  revalidatePath("/", "layout");
  return { done: "Átvezetés törölve" };
}
