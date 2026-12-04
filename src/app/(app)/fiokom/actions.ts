"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getUser } from "@/lib/session";

const HEX = /^#[0-9A-Fa-f]{6}$/;

export async function updateAppearance(form: FormData) {
  const user = await getUser();
  if (!user) return;
  const theme = String(form.get("theme"));
  const accentLight = String(form.get("accent_light"));
  const accentDark = String(form.get("accent_dark"));
  if (!["light", "dark", "system"].includes(theme) || !HEX.test(accentLight) || !HEX.test(accentDark)) return;

  const supabase = await createClient();
  await supabase
    .from("profiles")
    .update({ theme, accent_light: accentLight, accent_dark: accentDark })
    .eq("id", user.id);
  revalidatePath("/", "layout");
}
