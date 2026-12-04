"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type FormState = { error?: string; success?: string };

// A Supabase angol hibaüzenetei magyarul.
function translate(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login credentials")) return "Hibás e-mail cím vagy jelszó.";
  if (m.includes("email not confirmed")) return "Előbb erősítsd meg az e-mail címed a kapott levélben.";
  if (m.includes("already registered")) return "Ezzel az e-mail címmel már van fiók.";
  if (m.includes("password should be at least")) return "A jelszó legalább 8 karakter legyen.";
  if (m.includes("meghívókód")) return "Érvénytelen vagy lejárt meghívókód.";
  if (m.includes("database error saving new user")) return "Érvénytelen vagy lejárt meghívókód.";
  if (m.includes("rate limit")) return "Túl sok próbálkozás, várj egy kicsit.";
  if (m.includes("same as the old")) return "Az új jelszó nem lehet ugyanaz, mint a régi.";
  return "Valami hiba történt, próbáld újra.";
}

async function origin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "https";
  return `${proto}://${host}`;
}

function text(form: FormData, key: string) {
  return String(form.get(key) ?? "").trim();
}

export async function signIn(_prev: FormState, form: FormData): Promise<FormState> {
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: text(form, "email"),
    password: String(form.get("password") ?? ""),
  });
  if (error) return { error: translate(error.message) };
  redirect("/");
}

export async function signUp(_prev: FormState, form: FormData): Promise<FormState> {
  const code = text(form, "invite_code").toUpperCase();
  const password = String(form.get("password") ?? "");
  if (password.length < 8) return { error: "A jelszó legalább 8 karakter legyen." };

  const supabase = await createClient();
  const { data: valid } = await supabase.rpc("invite_is_valid", { p_code: code });
  if (!valid) return { error: "Érvénytelen vagy lejárt meghívókód." };

  const { data, error } = await supabase.auth.signUp({
    email: text(form, "email"),
    password,
    options: {
      data: { invite_code: code, full_name: text(form, "full_name") },
      emailRedirectTo: `${await origin()}/auth/callback`,
    },
  });
  if (error) return { error: translate(error.message) };
  if (data.session) redirect("/");
  return { success: "Elküldtük a megerősítő levelet. Kattints a benne lévő linkre, és már be is léphetsz." };
}

export async function requestPasswordReset(_prev: FormState, form: FormData): Promise<FormState> {
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(text(form, "email"), {
    redirectTo: `${await origin()}/auth/callback?next=/auth/uj-jelszo`,
  });
  if (error) return { error: translate(error.message) };
  return { success: "Ha van fiók ezzel a címmel, küldtünk egy levelet a jelszó visszaállításához." };
}

export async function setNewPassword(_prev: FormState, form: FormData): Promise<FormState> {
  const password = String(form.get("password") ?? "");
  if (password.length < 8) return { error: "A jelszó legalább 8 karakter legyen." };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: translate(error.message) };
  redirect("/");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/belepes");
}
