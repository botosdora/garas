import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SubPageHeader } from "@/components/SubPageHeader";
import { BRICK_COUNT, BrickHouse, HalfGauge } from "@/components/charts";
import { requireLedger } from "@/lib/session";
import { loadGoalHistory, loadGoals, loadHouse, monthLabel, monthlyIncome } from "@/lib/savings";
import { daysBetween } from "@/lib/dates";
import { formatFt, formatNumber } from "@/lib/format";
import { GoalEditForm } from "../../Forms";
import { archiveGoal } from "../../actions";
import { DangerAction, MenuLinkRow, MenuSheetRow, MoreMenu } from "@/components/sheet";
import { ArrowLeftRight, Settings, Trash2 } from "lucide-react";
import { formatFt as ft } from "@/lib/format";
import { HouseCosts, HouseSettings, LoanCalculator } from "./House";
import { GoalHistory } from "./GoalHistory";

export const metadata: Metadata = { title: "Cél · Garas" };

export default async function GoalPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { ledger } = await requireLedger();
  const goals = await loadGoals(ledger.ledger_id);
  const goal = goals.find((g) => g.id === id);
  if (!goal) notFound();
  const isHouse = goal.kind === "house";
  const [house, income, history] = await Promise.all([
    isHouse ? loadHouse(ledger.ledger_id, id) : null,
    isHouse ? monthlyIncome(ledger.ledger_id, ledger.month_start_day) : 0,
    loadGoalHistory(ledger.ledger_id, id),
  ]);
  const pctLabel = `${Math.round(goal.pct * 100)}%`;
  const filled = Math.floor(goal.pct * BRICK_COUNT);
  const monthsDiff =
    goal.planDate && goal.paceDate ? Math.round(daysBetween(goal.paceDate, goal.planDate) / 30.4) : null;

  return (
    <>
      <SubPageHeader
        back="/megtakaritasok"
        title={goal.name}
        action={
          <div className="flex shrink-0 items-center gap-2">
            <Link
              href={`/rogzites?tipus=felretetel&cel=${goal.id}&vissza=${encodeURIComponent(`/megtakaritasok/cel/${goal.id}`)}`}
              className="flex h-11 items-center rounded-full bg-hero px-3.5 text-[13px] font-extrabold text-neon"
            >
              + Félreteszek
            </Link>
            <MoreMenu title={goal.name}>
              <MenuSheetRow icon={<Settings aria-hidden size={19} />} label="Cél beállításai">
                <GoalEditForm goal={goal} />
              </MenuSheetRow>
              <MenuLinkRow
                icon={<ArrowLeftRight aria-hidden size={19} />}
                label="Meglévő pénz hozzárendelése"
                href={`/megtakaritasok/atcsoportositas?hova=${goal.id}`}
              />
              <DangerAction
                action={archiveGoal}
                fields={{ id: goal.id }}
                icon={<Trash2 aria-hidden size={19} />}
                label="Cél törlése"
                confirmTitle={`Törlöd ${goal.name.match(/^[aáeéiíoóöőuúüű]/i) ? "az" : "a"} ${goal.name} célt?`}
                confirmBody={
                  goal.balance > 0
                    ? `A rajta lévő ${ft(goal.balance)} nem vész el: az általános megtakarításhoz kerül.`
                    : undefined
                }
              />
            </MoreMenu>
          </div>
        }
      />
      <main className="flex flex-col gap-3.5 px-4 pt-3 pb-[110px]">
        {/* Haladás */}
        <section className="flex flex-col items-center gap-2.5 rounded-[28px] bg-accent-soft px-[18px] pt-[18px] pb-5 text-center">
          {isHouse ? (
            <BrickHouse pct={goal.pct} label={`${goal.name}: ${pctLabel}`} width={300} />
          ) : (
            <span className="origin-top scale-[1.6] pb-8">
              <HalfGauge pct={goal.pct} color="var(--accent)" label={`${goal.name}: ${pctLabel}`} />
            </span>
          )}
          <span className="font-display text-[44px] leading-none font-semibold tracking-[-0.03em]">{pctLabel}</span>
          <span className="text-sm font-bold">
            {formatNumber(goal.balance)} / {goal.target ? formatFt(goal.target) : "–"}
          </span>
          {isHouse && goal.target ? (
            <span className="text-xs text-muted">
              {filled} tégla a {BRICK_COUNT}-ből · 1 tégla ≈ {formatFt(Math.round(goal.target / BRICK_COUNT / 1000) * 1000)}
            </span>
          ) : null}
          {goal.deadline && <span className="text-xs font-bold text-warn">Határidő: {monthLabel(goal.deadline)}</span>}
        </section>

        {/* Mikor lesz meg */}
        <section className="grid grid-cols-2 gap-2.5">
          <div className="flex flex-col gap-1 rounded-[22px] border border-hero-border bg-hero p-4 text-hero-ink">
            <span className="text-xs font-semibold text-hero-muted">Terv szerint</span>
            <span className="font-display text-xl font-semibold text-neon">
              {goal.planDate ? monthLabel(goal.planDate) : "–"}
            </span>
            <span className="text-[11px] text-hero-muted">
              {goal.monthlyPlan ? `havi ${formatNumber(goal.monthlyPlan)} Ft-tal` : "add meg a havi tervet lent"}
            </span>
          </div>
          <div className="flex flex-col gap-1 rounded-[22px] border border-card-border bg-card p-4">
            <span className="text-xs font-semibold text-muted">Az eddigi tempóval</span>
            <span className="font-display text-xl font-semibold">{goal.paceDate ? monthLabel(goal.paceDate) : "–"}</span>
            <span
              className={`text-[11px] font-bold ${monthsDiff !== null && monthsDiff > 0 ? "text-positive" : monthsDiff !== null && monthsDiff < 0 ? "text-warn" : "text-muted"}`}
            >
              {goal.paceMonthly === 0
                ? "még nincs elég adat"
                : monthsDiff === null || monthsDiff === 0
                  ? `havi ~${formatNumber(goal.paceMonthly)} Ft`
                  : monthsDiff > 0
                    ? `${monthsDiff} hónappal hamarabb`
                    : `${-monthsDiff} hónappal később`}
            </span>
          </div>
        </section>

        <GoalHistory goalId={goal.id} events={history} />

        {isHouse && house && (
          <>
            <HouseSettings goalId={id} house={house} />
            <HouseCosts goalId={id} costs={house.costs} total={house.costsTotal} price={house.price} />
            <LoanCalculator goalId={id} loan={house.loan} years={house.loanYears} rate={house.loanRate} income={income} />
          </>
        )}

      </main>
    </>
  );
}
