import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { SubPageHeader } from "@/components/SubPageHeader";
import { CategoryIcon } from "@/components/CategoryIcon";
import { requireLedger } from "@/lib/session";
import { loadCategories } from "@/lib/settings";
import { formatNumber } from "@/lib/format";

export const metadata: Metadata = { title: "Kategóriák és keretek · Garas" };

export default async function CategoriesPage({ searchParams }: { searchParams: Promise<{ tipus?: string }> }) {
  const { tipus } = await searchParams;
  const kind = tipus === "bevetel" ? "income" : "expense";
  const { ledger } = await requireLedger();
  const { nodes } = await loadCategories(ledger.ledger_id, ledger.month_start_day);
  const list = nodes.filter((n) => n.kind === kind);
  const budgetTotal = list.reduce((s, n) => s + (n.budget ?? 0), 0);
  return (
    <>
      <SubPageHeader back="/fiokom" title="Kategóriák" />
      <main className="flex flex-col gap-3.5 px-4 pt-3 pb-[110px]">
        <nav aria-label="Kategória típusa" className="flex gap-0.5 self-start rounded-full bg-card p-[3px]">
          {[
            { href: "/fiokom/kategoriak", label: "Kiadás", on: kind === "expense" },
            { href: "/fiokom/kategoriak?tipus=bevetel", label: "Bevétel", on: kind === "income" },
          ].map((t) => (
            <Link
              key={t.href}
              href={t.href}
              replace
              aria-current={t.on ? "page" : undefined}
              className={`flex h-9 items-center rounded-full px-4 text-[13px] font-extrabold ${t.on ? "bg-ink text-bg" : "text-muted"}`}
            >
              {t.label}
            </Link>
          ))}
        </nav>
        {kind === "expense" && (
          <p className="px-1 text-sm text-muted">
            Koppints egy kategóriára az alkategóriák és a havi keret beállításához.
            {budgetTotal > 0 && <> A főkategóriák kerete összesen: <b className="text-ink">{formatNumber(budgetTotal)} Ft</b>.</>}
          </p>
        )}
        <section className="flex flex-col rounded-[28px] border border-card-border bg-card px-[18px] py-1.5">
          {list.map((c) => {
            const pct = c.budget ? Math.min(c.spent / c.budget, 1) : 0;
            return (
              <Link key={c.id} href={`/fiokom/kategoriak/${c.id}`} className="flex items-center gap-3 border-t border-line py-2.5 first:border-t-0">
                <span className="flex size-10 flex-none items-center justify-center rounded-[14px] bg-soft">
                  <CategoryIcon name={c.icon} size={19} />
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-sm font-extrabold">{c.name}</span>
                    {c.budget ? (
                      <span className="text-xs font-bold whitespace-nowrap text-muted">
                        {formatNumber(c.spent)} / {formatNumber(c.budget)}
                      </span>
                    ) : null}
                  </span>
                  {c.budget ? (
                    <span className="block h-1.5 rounded-[3px] bg-soft">
                      <span
                        className={`block h-1.5 rounded-[3px] ${c.spent > c.budget ? "bg-danger" : "bg-accent"}`}
                        style={{ width: `${pct * 100}%` }}
                      />
                    </span>
                  ) : (
                    <span className="truncate text-xs text-muted">
                      {c.subs.length > 0 ? c.subs.map((s) => s.name).join(", ") : kind === "expense" ? "nincs keret" : ""}
                    </span>
                  )}
                </span>
                <ChevronRight aria-hidden size={18} className="text-faint" />
              </Link>
            );
          })}
        </section>
        <Link
          href={`/fiokom/kategoriak/uj${kind === "income" ? "?tipus=bevetel" : ""}`}
          className="flex h-12 items-center justify-center rounded-[20px] border-[1.5px] border-line text-sm font-extrabold"
        >
          + Új {kind === "income" ? "bevételi " : ""}kategória
        </Link>
      </main>
    </>
  );
}
