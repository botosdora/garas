import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { SubPageHeader } from "@/components/SubPageHeader";
import { requireLedger } from "@/lib/session";
import { isActive, loadRecurring, type RecurringView } from "@/lib/settings";
import { formatFt, formatNumber, formatShortDate } from "@/lib/format";

export const metadata: Metadata = { title: "Rendszeres tételek · Garas" };

export default async function RecurringPage() {
  const { ledger } = await requireLedger();
  const items = await loadRecurring(ledger.ledger_id, ledger.month_start_day);
  const active = items.filter((i) => isActive(i));
  const ended = items.filter((i) => !isActive(i));
  const income = active.filter((i) => i.kind === "income");
  const expense = active.filter((i) => i.kind === "expense");
  return (
    <>
      <SubPageHeader back="/fiokom" title="Rendszeres tételek" />
      <main className="flex flex-col gap-3.5 px-4 pt-3 pb-[110px]">
        <p className="px-1 text-sm text-muted">
          Ezek maguktól megjelennek minden hónapban, nem kell őket rögzíteni. Csak az eltérést kell kezelni.
        </p>
        <Group title="Bevételek" kind="bevetel" items={income} />
        <Group title="Kiadások" kind="kiadas" items={expense} />
        {ended.length > 0 && (
          <section className="flex flex-col gap-1 rounded-[28px] border border-card-border bg-card p-[18px]">
            <h2 className="pb-1 text-[15px] font-extrabold text-muted">Megszüntetett</h2>
            {ended.map((i) => (
              <div key={i.id} className="flex justify-between border-t border-line py-2 text-sm text-muted first:border-t-0">
                <span>{i.name}</span>
                <span>{i.endsOn ? `${formatShortDate(i.endsOn)}-ig` : ""}</span>
              </div>
            ))}
          </section>
        )}
      </main>
    </>
  );
}

function Group({ title, kind, items }: { title: string; kind: "bevetel" | "kiadas"; items: RecurringView[] }) {
  const total = items.reduce((s, i) => s + i.amount, 0);
  return (
    <section className="flex flex-col gap-1 rounded-[28px] border border-card-border bg-card p-[18px]">
      <div className="flex items-center justify-between pb-1.5">
        <h2 className="text-[17px] font-extrabold">{title}</h2>
        <Link href={`/fiokom/rendszeres/uj?tipus=${kind}`} className="flex h-8 items-center rounded-full bg-soft px-3 text-xs font-extrabold">
          + Új
        </Link>
      </div>
      {items.length === 0 ? (
        <p className="text-sm text-muted">
          {kind === "bevetel" ? "Pl. fizetés: összeg és a jóváírás napja." : "Pl. albérlet, rezsi, internet, előfizetések, bérlet."}
        </p>
      ) : (
        <>
          <ul>
            {items.map((i) => (
              <li key={i.id} className="border-t border-line first:border-t-0">
                <Link href={`/fiokom/rendszeres/${i.id}`} className="flex items-center gap-3 py-2.5">
                  <span className="flex min-w-0 flex-1 flex-col gap-px">
                    <span className="truncate text-sm font-extrabold">{i.name}</span>
                    <span className="truncate text-xs text-muted">
                      minden hó {i.day}.{i.categoryName ? ` · ${i.categoryName}` : ""}
                      {i.skipped ? " · ebben a hónapban kihagyva" : ""}
                    </span>
                  </span>
                  <span className={`text-sm font-extrabold whitespace-nowrap ${i.skipped ? "text-faint line-through" : kind === "bevetel" ? "text-positive" : ""}`}>
                    {formatNumber(i.amount)}
                  </span>
                  <ChevronRight aria-hidden size={18} className="text-faint" />
                </Link>
              </li>
            ))}
          </ul>
          <div className="flex justify-between border-t border-line pt-2.5 text-sm font-extrabold">
            <span>Havonta összesen</span>
            <span>{formatFt(total)}</span>
          </div>
        </>
      )}
    </section>
  );
}
