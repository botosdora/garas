"use client";

import { useEffect, useState, useTransition } from "react";
import { BellRing, LoaderCircle, Share } from "lucide-react";
import { showToast } from "@/components/Toast";
import {
  removePushSubscription,
  savePushSubscription,
  sendTestPush,
  setNotifyPref,
  setReminderTime,
  type NotifyKey,
} from "./notify-actions";

type Prefs = Record<NotifyKey, boolean> & { daily_reminder_time: string };

const ITEMS: { key: NotifyKey; title: string; sub: string }[] = [
  { key: "notify_daily", title: "Napi emlékeztető", sub: "Hogy rögzítsd a napi kiadásaidat" },
  { key: "notify_budget", title: "Keret 75% és 100%", sub: "Ha egy keret fogyóban van" },
  { key: "notify_monthly_summary", title: "Havi összefoglaló", sub: "A hónap lezárásakor" },
  { key: "notify_goal_milestone", title: "Cél mérföldkő", sub: "Pl. a ház elérte a 25%-ot" },
  { key: "notify_goal_behind", title: "Lemaradás", sub: "Ha egy célra a hónapban még nem tettél félre" },
];

function urlBase64ToUint8Array(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

type DeviceState = "loading" | "unsupported" | "ios-install" | "denied" | "off" | "on";

export function Notifications({ vapidKey, prefs }: { vapidKey: string | null; prefs: Prefs }) {
  const [device, setDevice] = useState<DeviceState>("loading");
  const [busy, startBusy] = useTransition();
  const [values, setValues] = useState(prefs);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const ios = /iPad|iPhone|iPod/.test(navigator.userAgent);
      const standalone = window.matchMedia("(display-mode: standalone)").matches;
      let state: DeviceState;
      if (!("serviceWorker" in navigator) || !("PushManager" in window)) state = ios && !standalone ? "ios-install" : "unsupported";
      else if (Notification.permission === "denied") state = "denied";
      else {
        const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
        state = (await reg.pushManager.getSubscription()) ? "on" : "off";
      }
      if (!cancelled) setDevice(state);
    })().catch(() => !cancelled && setDevice("unsupported"));
    return () => {
      cancelled = true;
    };
  }, []);

  function enable() {
    if (!vapidKey) return;
    startBusy(async () => {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setDevice(permission === "denied" ? "denied" : "off");
        return;
      }
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(vapidKey) });
      const res = await savePushSubscription(JSON.parse(JSON.stringify(sub)), navigator.userAgent);
      if (res.ok) {
        setDevice("on");
        showToast("Értesítések bekapcsolva");
      } else showToast("Nem sikerült, próbáld újra");
    });
  }

  function disable() {
    startBusy(async () => {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        await removePushSubscription(sub.endpoint);
        await sub.unsubscribe();
      }
      setDevice("off");
      showToast("Kikapcsolva ezen az eszközön");
    });
  }

  function test() {
    startBusy(async () => {
      const r = await sendTestPush();
      showToast(r.message);
    });
  }

  function toggle(key: NotifyKey) {
    const on = !values[key];
    setValues({ ...values, [key]: on });
    setNotifyPref(key, on);
  }

  return (
    <section className="flex flex-col rounded-[28px] border border-card-border bg-card px-[18px] pt-3 pb-1.5">
      <h2 className="pb-2 text-[17px] font-extrabold">Értesítések</h2>

      <div className="flex flex-col gap-2.5 rounded-[20px] bg-soft p-3.5">
        {!vapidKey ? (
          <p className="text-sm text-muted">Az értesítések küldése még nincs beállítva a szerveren.</p>
        ) : device === "loading" ? (
          <LoaderCircle aria-label="Betöltés" size={20} className="animate-spin text-muted" />
        ) : device === "ios-install" ? (
          <p className="text-sm leading-relaxed">
            iPhone-on az értesítésekhez előbb tedd ki a Garast a kezdőképernyőre: koppints lent a{" "}
            <Share aria-label="Megosztás" size={15} className="inline align-[-2px]" /> gombra, majd{" "}
            <b>„Főképernyőhöz adás”</b>. Utána onnan nyisd meg, és itt kapcsold be.
          </p>
        ) : device === "unsupported" ? (
          <p className="text-sm text-muted">Ez a böngésző nem tud értesítést fogadni.</p>
        ) : device === "denied" ? (
          <p className="text-sm text-muted">
            Az értesítések le vannak tiltva ennél az oldalnál. A telefon beállításaiban (Értesítések › Garas) engedélyezheted.
          </p>
        ) : device === "off" ? (
          <>
            <p className="text-sm text-muted">Ezen az eszközön még nincsenek bekapcsolva.</p>
            <button
              type="button"
              onClick={enable}
              disabled={busy}
              className="flex h-12 items-center justify-center gap-2 rounded-[18px] bg-neon text-sm font-extrabold text-neon-ink"
            >
              {busy ? <LoaderCircle aria-hidden size={18} className="animate-spin" /> : <BellRing aria-hidden size={18} />}
              Bekapcsolás ezen az eszközön
            </button>
          </>
        ) : (
          <>
            <p className="flex items-center gap-2 text-sm font-bold">
              <BellRing aria-hidden size={17} className="text-positive" /> Bekapcsolva ezen az eszközön
            </p>
            <div className="flex gap-2">
              <button type="button" onClick={test} disabled={busy} className="h-10 flex-1 rounded-full bg-ink text-xs font-extrabold text-bg">
                Próbaértesítés
              </button>
              <button type="button" onClick={disable} disabled={busy} className="h-10 flex-1 rounded-full border-[1.5px] border-line text-xs font-extrabold">
                Kikapcsolás
              </button>
            </div>
          </>
        )}
      </div>

      {ITEMS.map((item) => (
        <div key={item.key} className="flex flex-col border-t border-line py-3 first-of-type:border-t-0">
          <div className="flex items-center gap-3">
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="text-sm font-extrabold">{item.title}</span>
              <span className="text-xs text-muted">{item.sub}</span>
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={values[item.key]}
              aria-label={item.title}
              onClick={() => toggle(item.key)}
              className={`flex h-[30px] w-[50px] flex-none rounded-full p-[3px] transition-colors ${
                values[item.key] ? "justify-end bg-neon" : "justify-start bg-line"
              }`}
            >
              <span className={`size-6 rounded-full transition-colors ${values[item.key] ? "bg-[#121212]" : "bg-card"}`} />
            </button>
          </div>
          {item.key === "notify_daily" && values.notify_daily && (
            <label className="mt-2 flex items-center justify-between gap-3 rounded-2xl bg-soft px-3.5 py-2 text-sm font-bold">
              Időpont
              <input
                type="time"
                defaultValue={values.daily_reminder_time.slice(0, 5)}
                onChange={(e) => e.target.value && setReminderTime(e.target.value)}
                className="rounded-xl bg-card px-3 py-1.5 font-extrabold outline-none focus:ring-2 focus:ring-accent"
              />
            </label>
          )}
        </div>
      ))}
    </section>
  );
}
