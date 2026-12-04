import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

// Egy kérésen belül csak egyszer kérdezzük le (React cache).

export const getUser = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return data.user;
});

export const getProfile = cache(async () => {
  const user = await getUser();
  if (!user) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
  return data;
});

/** Az aktív kassza: most mindenkinek az első (saját) kasszája. */
export const getLedger = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.rpc("my_ledgers");
  return data?.[0] ?? null;
});

/** Bejelentkezett felhasználó és kasszája; ha nincs, a belépésre küld. */
export async function requireLedger() {
  const user = await getUser();
  if (!user) redirect("/belepes");
  const ledger = await getLedger();
  if (!ledger) throw new Error("Nem található kassza ehhez a fiókhoz.");
  return { user, ledger };
}
