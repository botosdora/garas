"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getUser } from "@/lib/session";
import { pushConfigured, sendPush } from "@/lib/push";

type Sub = { endpoint: string; keys: { p256dh: string; auth: string } };

/** Ennek az eszköznek a feliratkozása (ugyanarra a címre csak egy sor). */
export async function savePushSubscription(sub: Sub, userAgent: string) {
  const user = await getUser();
  if (!user) return { ok: false };
  if (!sub?.endpoint?.startsWith("https://") || !sub.keys?.p256dh || !sub.keys?.auth) return { ok: false };
  const supabase = await createClient();
  await supabase.from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
  const { error } = await supabase.from("push_subscriptions").insert({
    user_id: user.id,
    endpoint: sub.endpoint,
    p256dh: sub.keys.p256dh,
    auth: sub.keys.auth,
    user_agent: userAgent.slice(0, 200),
  });
  revalidatePath("/fiokom");
  return { ok: !error };
}

export async function removePushSubscription(endpoint: string) {
  const user = await getUser();
  if (!user) return;
  const supabase = await createClient();
  await supabase.from("push_subscriptions").delete().eq("endpoint", endpoint).eq("user_id", user.id);
  revalidatePath("/fiokom");
}

const KEYS = ["notify_daily", "notify_budget", "notify_monthly_summary", "notify_goal_milestone", "notify_goal_behind"] as const;
export type NotifyKey = (typeof KEYS)[number];

export async function setNotifyPref(key: NotifyKey, on: boolean) {
  const user = await getUser();
  if (!user || !KEYS.includes(key)) return;
  const supabase = await createClient();
  const patch: Partial<Record<NotifyKey, boolean>> = { [key]: on };
  await supabase.from("profiles").update(patch).eq("id", user.id);
  revalidatePath("/fiokom");
}

export async function setReminderTime(time: string) {
  const user = await getUser();
  if (!user || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return;
  const supabase = await createClient();
  await supabase.from("profiles").update({ daily_reminder_time: time }).eq("id", user.id);
  revalidatePath("/fiokom");
}

/** Próbaértesítés a felhasználó összes eszközére. */
export async function sendTestPush(): Promise<{ ok: boolean; message: string }> {
  const user = await getUser();
  if (!user) return { ok: false, message: "Lépj be újra." };
  if (!pushConfigured()) return { ok: false, message: "Az értesítések küldése még nincs beállítva a szerveren." };
  const supabase = await createClient();
  const { data: subs } = await supabase.from("push_subscriptions").select("endpoint, p256dh, auth").eq("user_id", user.id);
  if (!subs?.length) return { ok: false, message: "Ezen a fiókon még egy eszközön sincs bekapcsolva." };
  let sent = 0;
  for (const s of subs) {
    const r = await sendPush(
      { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
      { title: "Szia! 👋", body: "Így fognak kinézni a Garas értesítései.", url: "/fiokom", tag: "teszt" },
    );
    if (r === "ok") sent++;
    if (r === "gone") await supabase.from("push_subscriptions").delete().eq("endpoint", s.endpoint);
  }
  return sent > 0
    ? { ok: true, message: sent === 1 ? "Elküldve" : `Elküldve ${sent} eszközre` }
    : { ok: false, message: "Nem sikerült elküldeni. Kapcsold ki és be újra ezen az eszközön." };
}
