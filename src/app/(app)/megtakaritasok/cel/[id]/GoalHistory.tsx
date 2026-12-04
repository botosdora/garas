"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { ArrowDown, ArrowLeftRight, ArrowUp, ChevronRight, Trash2 } from "lucide-react";
import { showToast } from "@/components/Toast";
import { useConfirm } from "@/components/sheet";
import { MONTHS, formatNumber, formatShortDate } from "@/lib/format";
import type { GoalEvent } from "@/lib/savings";
import { deleteEntry } from "@/app/rogzites/actions";

/** A cél naplója hónapokra bontva: mikor mennyi került rá, mennyi ment le róla. */
export function GoalHistory({ goalId, events }: { goalId: string; events: GoalEvent[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const months = new Map<string, GoalEvent[]>();
  for (const e of events) {
    const key = e.date.slice(0, 7);
    months.set(key, [...(months.get(key) ?? []), e]);
  }
  const back = encodeURIComponent(`/megtakaritasok/cel/${goalId}`);

  const confirm = useConfirm();
  async function remove(e: GoalEvent) {
    if (!(await confirm({ title: "Törlöd ezt a tételt?", body: e.title, confirmLabel: "Törlés", danger: true }))) return;
    start(async () => {
      const r = await deleteEntry(e.id);
      showToast(r.ok ? "Törölve" : r.error);
      router.refresh();
    });
  }

  return (
    <section className="flex flex-col gap-1 rounded-[28px] border border-card-border bg-card p-[18px]">
      <h2 className="pb-1 text-[17px] font-extrabold">Napló</h2>
      {events.length === 0 && <p className="text-sm text-muted">Még nem került pénz erre a célra.</p>}
      {[...months].map(([month, list]) => {
        const [y, m] = month.split("-").map(Number);
        const sum = list.reduce((s, e) => s + e.delta, 0);
        return (
          <div key={month} className="flex flex-col">
            <div className="flex justify-between pt-3 pb-1 text-xs font-extrabold text-muted">
              <span>
                {y}. {MONTHS[m - 1]}
              </span>
              <span className={sum > 0 ? "text-positive" : ""}>
                {sum > 0 ? "+" : sum < 0 ? "−" : ""}
                {formatNumber(Math.abs(sum))} Ft
              </span>
            </div>
            <ul>
              {list.map((e) => {
                const icon =
                  e.kind === "saving" ? (
                    <ArrowDown aria-hidden size={16} strokeWidth={2.6} />
                  ) : e.kind === "withdrawal" ? (
                    <ArrowUp aria-hidden size={16} strokeWidth={2.6} />
                  ) : (
                    <ArrowLeftRight aria-hidden size={16} strokeWidth={2.2} />
                  );
                const body = (
                  <>
                    <span
                      className={`flex size-9 flex-none items-center justify-center rounded-full ${
                        e.delta > 0 ? "bg-neon text-neon-ink" : "bg-soft"
                      }`}
                    >
                      {icon}
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col gap-px">
                      <span className="truncate text-sm font-extrabold">{e.title}</span>
                      <span className="truncate text-xs text-muted">
                        {formatShortDate(e.date)}
                        {e.meta ? ` · ${e.meta}` : ""}
                      </span>
                    </span>
                    <span className={`text-sm font-extrabold whitespace-nowrap ${e.delta > 0 ? "text-positive" : ""}`}>
                      {e.delta > 0 ? "+" : "−"}
                      {formatNumber(Math.abs(e.delta))}
                    </span>
                  </>
                );
                return (
                  <li key={e.id} className="border-t border-line first:border-t-0">
                    {e.editable ? (
                      <Link href={`/rogzites?id=${e.id}&vissza=${back}`} className="flex items-center gap-3 py-2.5">
                        {body}
                        <ChevronRight aria-hidden size={16} className="text-faint" />
                      </Link>
                    ) : (
                      <div className="flex items-center gap-3 py-2.5">
                        {body}
                        <button
                          type="button"
                          onClick={() => remove(e)}
                          disabled={pending}
                          aria-label={`${e.title} törlése`}
                          className="flex size-7 flex-none items-center justify-center rounded-full text-faint"
                        >
                          <Trash2 aria-hidden size={15} />
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </section>
  );
}
