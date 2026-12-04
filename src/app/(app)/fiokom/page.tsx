import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Download, LogOut } from "lucide-react";
import { SubPageHeader } from "@/components/SubPageHeader";
import { getProfile, requireLedger } from "@/lib/session";
import { isActive, loadCategories, loadRecurring } from "@/lib/settings";
import { formatNumber } from "@/lib/format";
import { signOut } from "@/app/(auth)/actions";
import { AppearanceForm } from "./AppearanceForm";
import { MonthStartForm, NameForm } from "./FinanceForms";
import { Notifications } from "./Notifications";
import { SheetButton } from "@/components/sheet";

export const metadata: Metadata = { title: "Fiókom · Garas" };

const row = "flex items-center gap-3 border-t border-line py-3 first:border-t-0";

export default async function AccountPage() {
  const { ledger } = await requireLedger();
  const [profile, recurring, cats] = await Promise.all([
    getProfile(),
    loadRecurring(ledger.ledger_id, ledger.month_start_day),
    loadCategories(ledger.ledger_id, ledger.month_start_day),
  ]);
  const name = profile?.full_name || "";
  const initial = (name || profile?.email || "?").trim().charAt(0).toUpperCase();
  const active = recurring.filter((r) => isActive(r));
  const inc = active.filter((r) => r.kind === "income");
  const exp = active.filter((r) => r.kind === "expense");
  const expenseCats = cats.nodes.filter((n) => n.kind === "expense");
  const budgetCount =
    expenseCats.filter((c) => c.budget).length + expenseCats.reduce((s, c) => s + c.subs.filter((x) => x.budget).length, 0);
  const sum = (l: typeof active) => l.reduce((s, r) => s + r.amount, 0);

  const money = [
    {
      href: "/fiokom/rendszeres",
      title: "Rendszeres bevételek",
      sub:
        inc.length === 0
          ? "Még nincs: pl. fizetés"
          : inc.length === 1
            ? `${inc[0].name} · ${formatNumber(inc[0].amount)} Ft · minden hó ${inc[0].day}.`
            : `${inc.length} tétel · ${formatNumber(sum(inc))} Ft havonta`,
    },
    {
      href: "/fiokom/rendszeres",
      title: "Rendszeres kiadások",
      sub: exp.length === 0 ? "Még nincs: pl. albérlet, előfizetések" : `${exp.length} tétel · ${formatNumber(sum(exp))} Ft havonta`,
    },
    {
      href: "/fiokom/kategoriak",
      title: "Kategóriák és keretek",
      sub: `${expenseCats.length} kategória · ${budgetCount === 0 ? "még nincs keret" : `${budgetCount} kerettel`}`,
    },
    {
      href: "/vagyon",
      title: "Kezdő egyenlegek",
      sub: "Folyószámla, pénztárca: Vagyon › Egyeztetés",
    },
    {
      href: "/megtakaritasok",
      title: "Meglévő megtakarítások",
      sub: "Megtakarítások › Hol van a pénz? › + Új",
    },
  ];

  return (
    <>
      <SubPageHeader back="/" title="Fiókom" />
      <main className="flex flex-col gap-3.5 px-4 pt-3 pb-[110px]">
        <section className="flex items-center gap-3.5 rounded-[28px] border border-hero-border bg-hero p-[18px] text-hero-ink">
          <span className="flex size-14 flex-none items-center justify-center rounded-full bg-neon font-display text-[22px] font-bold text-neon-ink">
            {initial}
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="truncate text-[17px] font-extrabold">{name || "Névtelen"}</span>
            <span className="truncate text-xs text-hero-muted">{ledger.name} · 1 tag</span>
          </span>
          <SheetButton
            title="Név"
            label="Szerkesztés"
            className="flex h-[34px] items-center rounded-full bg-hero-track px-3 text-xs font-extrabold"
          >
            <NameForm name={name} />
          </SheetButton>
        </section>

        <section className="flex flex-col gap-3 rounded-[28px] border border-card-border bg-card p-5">
          <h2 className="text-[17px] font-extrabold">Megjelenés</h2>
          <AppearanceForm
            theme={profile?.theme ?? "system"}
            accentLight={profile?.accent_light ?? "#7B61FF"}
            accentDark={profile?.accent_dark ?? "#3D7BFF"}
          />
        </section>

        <section className="flex flex-col rounded-[28px] border border-card-border bg-card px-[18px] pt-3 pb-1.5">
          <h2 className="pb-1 text-[17px] font-extrabold">Pénzügyek</h2>
          {money.map((m) => (
            <Link key={m.title} href={m.href} className={row}>
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="text-sm font-extrabold">{m.title}</span>
                <span className="truncate text-xs text-muted">{m.sub}</span>
              </span>
              <ChevronRight aria-hidden size={18} className="text-faint" />
            </Link>
          ))}
          <SheetButton
            title="Hónap kezdőnapja"
            className={`${row} w-full text-left`}
            label={
              <>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="text-sm font-extrabold">Hónap kezdőnapja</span>
                  <span className="text-xs text-muted">Minden hónap {ledger.month_start_day}. napja</span>
                </span>
                <ChevronRight aria-hidden size={18} className="text-faint" />
              </>
            }
          >
            <MonthStartForm day={ledger.month_start_day} />
          </SheetButton>
        </section>

        <Notifications
          vapidKey={process.env.VAPID_PUBLIC_KEY ?? null}
          prefs={{
            notify_daily: profile?.notify_daily ?? true,
            notify_budget: profile?.notify_budget ?? true,
            notify_monthly_summary: profile?.notify_monthly_summary ?? true,
            notify_goal_milestone: profile?.notify_goal_milestone ?? true,
            notify_goal_behind: profile?.notify_goal_behind ?? false,
            daily_reminder_time: profile?.daily_reminder_time ?? "21:00",
          }}
        />

        <section className="flex flex-col rounded-[28px] border border-card-border bg-card px-[18px] pt-3 pb-3">
          <h2 className="pb-1 text-[17px] font-extrabold">Fiók</h2>
          <div className={`${row} justify-between text-sm`}>
            <span className="font-extrabold">E-mail</span>
            <span className="truncate text-muted">{profile?.email}</span>
          </div>
          <Link href="/auth/uj-jelszo" className={`${row} text-sm font-extrabold`}>
            <span className="flex-1">Jelszó módosítása</span>
            <ChevronRight aria-hidden size={18} className="text-faint" />
          </Link>
          <a href="/api/export" download className={`${row} text-sm font-extrabold`}>
            <span className="flex flex-1 flex-col gap-0.5">
              <span>Adatmentés</span>
              <span className="text-xs font-semibold text-muted">Az összes tétel egy Excelben is megnyitható fájlban</span>
            </span>
            <Download aria-hidden size={18} className="text-faint" />
          </a>
          <form action={signOut} className="pt-2">
            <button
              type="submit"
              className="flex h-11 w-full items-center justify-center gap-2 rounded-full border-[1.5px] border-line text-sm font-extrabold text-danger"
            >
              <LogOut aria-hidden size={18} />
              Kijelentkezés
            </button>
          </form>
        </section>
      </main>
    </>
  );
}
