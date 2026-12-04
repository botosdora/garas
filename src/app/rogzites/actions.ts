"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireLedger } from "@/lib/session";

export type EntryInput = {
  /** ha meg van adva, egy meglévő tételt módosítunk */
  id?: string | null;
  kind: "expense" | "income" | "saving";
  amount: number;
  occurredOn: string;
  categoryId: string | null;
  accountId: string | null;
  assetId: string | null;
  goalId: string | null;
  note: string;
};

export type EntryResult = { ok: true } | { ok: false; error: string };

/** Megnézi, hogy az azonosító a saját kasszához tartozik-e (a külső kulcs ezt nem ellenőrzi). */
async function belongs(table: "categories" | "accounts" | "savings_assets" | "goals", id: string | null, ledgerId: string) {
  if (!id) return true;
  const supabase = await createClient();
  const { data } = await supabase.from(table).select("id").eq("id", id).eq("ledger_id", ledgerId).maybeSingle();
  return Boolean(data);
}

export async function saveEntry(input: EntryInput): Promise<EntryResult> {
  const { ledger } = await requireLedger();
  const amount = Math.round(Number(input.amount));
  if (!Number.isFinite(amount) || amount <= 0 || amount > 999_999_999)
    return { ok: false, error: "Adj meg egy összeget." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.occurredOn)) return { ok: false, error: "Hibás dátum." };
  if (!["expense", "income", "saving"].includes(input.kind)) return { ok: false, error: "Ismeretlen tételfajta." };
  if (input.kind !== "saving" && !input.categoryId) return { ok: false, error: "Válassz kategóriát." };
  if (!input.accountId) return { ok: false, error: "Nincs kiválasztva számla." };
  if (input.kind === "saving" && !input.assetId) return { ok: false, error: "Válaszd ki, hová teszed félre." };

  const checks = await Promise.all([
    belongs("categories", input.kind === "saving" ? null : input.categoryId, ledger.ledger_id),
    belongs("accounts", input.accountId, ledger.ledger_id),
    belongs("savings_assets", input.kind === "saving" ? input.assetId : null, ledger.ledger_id),
    belongs("goals", input.kind === "saving" ? input.goalId : null, ledger.ledger_id),
  ]);
  if (checks.includes(false)) return { ok: false, error: "Valami nem stimmel, frissítsd az oldalt." };

  const supabase = await createClient();
  const row = {
    kind: input.kind,
    amount,
    occurred_on: input.occurredOn,
    category_id: input.kind === "saving" ? null : input.categoryId,
    account_id: input.accountId,
    asset_id: input.kind === "saving" ? input.assetId : null,
    goal_id: input.kind === "saving" ? input.goalId : null,
    note: input.note.trim().slice(0, 500) || null,
  };
  const { error } = input.id
    ? await supabase.from("transactions").update(row).eq("id", input.id).eq("ledger_id", ledger.ledger_id)
    : await supabase.from("transactions").insert({ ...row, ledger_id: ledger.ledger_id });
  if (error) return { ok: false, error: "Nem sikerült menteni, próbáld újra." };

  revalidatePath("/", "layout");
  return { ok: true };
}

export async function deleteEntry(id: string): Promise<EntryResult> {
  const { ledger } = await requireLedger();
  const supabase = await createClient();
  const { error } = await supabase.from("transactions").delete().eq("id", id).eq("ledger_id", ledger.ledger_id);
  if (error) return { ok: false, error: "Nem sikerült törölni, próbáld újra." };
  revalidatePath("/", "layout");
  return { ok: true };
}
