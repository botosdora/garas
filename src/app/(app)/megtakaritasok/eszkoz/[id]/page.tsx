import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SubPageHeader } from "@/components/SubPageHeader";
import { createClient } from "@/lib/supabase/server";
import { requireLedger } from "@/lib/session";
import { ASSET_KIND_LABEL, loadGoals } from "@/lib/savings";
import { todayIso } from "@/lib/dates";
import { formatFt, formatNumber } from "@/lib/format";
import { AssetEditForm, WithdrawForm } from "../../Forms";
import { archiveAsset } from "../../actions";
import { DangerAction, MenuSheetRow, MoreMenu, SheetButton } from "@/components/sheet";
import { ArrowUp, Pencil, Trash2 } from "lucide-react";

export const metadata: Metadata = { title: "Megtakarítás · Garas" };

export default async function AssetPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { ledger } = await requireLedger();
  const supabase = await createClient();
  const [assetRes, balRes, accRes, goals, flowRes] = await Promise.all([
    supabase
      .from("savings_assets")
      .select("id, name, kind, maturity_date, note")
      .eq("id", id)
      .eq("ledger_id", ledger.ledger_id)
      .is("archived_at", null)
      .maybeSingle(),
    supabase.rpc("asset_balances", { p_ledger_id: ledger.ledger_id }),
    supabase.from("accounts").select("id, name, kind").eq("ledger_id", ledger.ledger_id).is("archived_at", null),
    loadGoals(ledger.ledger_id),
    supabase
      .from("transactions")
      .select("kind, amount, principal, goal_id")
      .eq("ledger_id", ledger.ledger_id)
      .eq("asset_id", id)
      .in("kind", ["saving", "withdrawal"]),
  ]);
  const asset = assetRes.data;
  if (!asset) notFound();
  const bal = balRes.data?.find((a) => a.asset_id === id);
  const balance = bal?.balance ?? 0;
  const earned = bal?.earned ?? 0;
  // Melyik célé a legtöbb pénz ezen az eszközön? Kivételnél ezt ajánljuk fel.
  const perGoal = new Map<string, number>();
  for (const t of flowRes.data ?? []) {
    const k = t.goal_id ?? "";
    perGoal.set(k, (perGoal.get(k) ?? 0) + (t.kind === "saving" ? t.amount : -(t.principal ?? t.amount)));
  }
  const defaultGoal = [...perGoal].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "";
  const accounts = (accRes.data ?? [])
    .sort((a, b) => (a.kind === "checking" ? -1 : 1) - (b.kind === "checking" ? -1 : 1))
    .map((a) => ({ value: a.id, label: a.name }));

  return (
    <>
      <SubPageHeader
        back="/megtakaritasok"
        title={asset.name}
        action={
          <MoreMenu title={asset.name}>
            <MenuSheetRow icon={<Pencil aria-hidden size={19} />} label="Adatok szerkesztése">
              <AssetEditForm asset={{ id, name: asset.name, maturity: asset.maturity_date, note: asset.note }} />
            </MenuSheetRow>
            <DangerAction
              action={archiveAsset}
              fields={{ id }}
              icon={<Trash2 aria-hidden size={19} />}
              label="Eszköz törlése"
              confirmTitle={`Törlöd: ${asset.name}?`}
              disabledHint={balance > 0 ? "Előbb vedd ki a rajta lévő pénzt (Kivétel)." : undefined}
            />
          </MoreMenu>
        }
      />
      <main className="flex flex-col gap-3.5 px-4 pt-3 pb-[110px]">
        <section className="flex flex-col gap-1 rounded-[28px] border border-hero-border bg-hero p-5 text-hero-ink">
          <span className="text-[13px] font-semibold text-hero-muted">{ASSET_KIND_LABEL[asset.kind] ?? "Egyéb"}</span>
          <span className="font-display text-4xl font-semibold tracking-[-0.03em]">{formatFt(balance)}</span>
          {earned !== 0 && (
            <span className="text-[13px] text-hero-muted">
              Eddigi hozam: <b className="text-neon">+{formatNumber(earned)} Ft</b>
            </span>
          )}
        </section>

        {balance > 0 && (
          <SheetButton
            title="Kivétel"
            label={
              <>
                <ArrowUp aria-hidden size={18} strokeWidth={2.6} />
                Kivétel rögzítése
              </>
            }
            className="flex h-12 items-center justify-center gap-2 rounded-[20px] border-[1.5px] border-line bg-card text-sm font-extrabold"
          >
            <WithdrawForm
              assetId={id}
              balance={balance}
              accounts={accounts}
              goals={goals.map((g) => ({ value: g.id, label: `${g.name} · ${formatFt(g.balance)}` }))}
              defaultGoal={defaultGoal}
              today={todayIso()}
            />
          </SheetButton>
        )}
        {asset.maturity_date && (
          <p className="px-2 text-center text-xs text-muted">Lejárat: {asset.maturity_date.replaceAll("-", ". ")}.</p>
        )}
        <p className="px-2 text-center text-xs text-muted">
          Félretenni a + gombbal tudsz, a „Félretétel” fülön.
        </p>
      </main>
    </>
  );
}
