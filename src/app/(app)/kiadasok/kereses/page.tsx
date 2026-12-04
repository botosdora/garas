import type { Metadata } from "next";
import Link from "next/link";
import { Search } from "lucide-react";
import { SubPageHeader } from "@/components/SubPageHeader";
import { createClient } from "@/lib/supabase/server";
import { requireLedger } from "@/lib/session";
import { MONTHS, formatNumber, formatShortDate } from "@/lib/format";

export const metadata: Metadata = { title: "Keresés · Garas" };

const KIND_LABEL: Record<string, string> = {
  expense: "Kiadás",
  income: "Bevétel",
  saving: "Félretétel",
  withdrawal: "Kivétel",
  transfer: "Átvezetés",
  adjustment: "Egyeztetés",
};

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q: raw = "" } = await searchParams;
  // A szűrőbe kerülő szövegből kivesszük a különleges jeleket
  const q = raw.replace(/[,()*%\\"]/g, " ").trim().slice(0, 60);
  const { ledger } = await requireLedger();
  const supabase = await createClient();

  let results: {
    id: string;
    kind: string;
    amount: number;
    occurred_on: string;
    note: string | null;
    category: string | null;
  }[] = [];
  if (q.length >= 2) {
    const { data: cats } = await supabase
      .from("categories")
      .select("id, name, parent_id")
      .eq("ledger_id", ledger.ledger_id);
    const all = cats ?? [];
    const hit = all.filter((c) => c.name.toLowerCase().includes(q.toLowerCase())).map((c) => c.id);
    // a főkategória találata az alkategóriáit is hozza
    const ids = [...new Set([...hit, ...all.filter((c) => c.parent_id && hit.includes(c.parent_id)).map((c) => c.id)])];
    const digits = q.replace(/\s/g, "");
    const filters = [`note.ilike.*${q}*`];
    if (ids.length) filters.push(`category_id.in.(${ids.join(",")})`);
    if (/^\d+$/.test(digits)) filters.push(`amount.eq.${digits}`);
    const { data } = await supabase
      .from("transactions")
      .select("id, kind, amount, occurred_on, note, category_id")
      .eq("ledger_id", ledger.ledger_id)
      .or(filters.join(","))
      .order("occurred_on", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(100);
    const name = (id: string | null) => {
      const c = all.find((x) => x.id === id);
      if (!c) return null;
      const p = c.parent_id ? all.find((x) => x.id === c.parent_id) : null;
      return p ? `${p.name} › ${c.name}` : c.name;
    };
    results = (data ?? []).map((t) => ({ ...t, category: name(t.category_id) }));
  }

  const months = new Map<string, typeof results>();
  for (const r of results) months.set(r.occurred_on.slice(0, 7), [...(months.get(r.occurred_on.slice(0, 7)) ?? []), r]);
  const editable = (k: string) => k === "expense" || k === "income" || k === "saving";

  return (
    <>
      <SubPageHeader back="/kiadasok" title="Keresés" />
      <main className="flex flex-col gap-3.5 px-4 pt-3 pb-[110px]">
        <form action="/kiadasok/kereses" className="relative">
          <Search aria-hidden size={19} className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-faint" />
          <input
            name="q"
            type="search"
            defaultValue={raw}
            autoFocus
            placeholder="pl. pizza, Lidl, Étel, 4290"
            aria-label="Keresés a tételek között"
            className="h-12 w-full rounded-full border-[1.5px] border-line bg-card pr-4 pl-11 text-[15px] font-semibold outline-none focus:border-accent"
          />
        </form>
        {q.length >= 2 && (
          <p className="px-1 text-xs font-bold text-muted">
            {results.length === 0
              ? "Nincs találat."
              : `${results.length}${results.length === 100 ? "+" : ""} találat · összesen ${formatNumber(
                  results.filter((r) => r.kind === "expense").reduce((s, r) => s + r.amount, 0),
                )} Ft kiadás`}
          </p>
        )}
        {q.length < 2 && (
          <p className="px-1 text-sm text-muted">Kereshetsz megjegyzésre, kategóriára vagy pontos összegre.</p>
        )}
        {[...months].map(([month, list]) => {
          const [y, m] = month.split("-").map(Number);
          return (
            <section key={month} className="flex flex-col rounded-[22px] border border-card-border bg-card px-3.5 py-1.5">
              <span className="pt-2.5 pb-1 text-xs font-extrabold text-muted">
                {y}. {MONTHS[m - 1]}
              </span>
              {list.map((r) => {
                const body = (
                  <>
                    <span className="flex min-w-0 flex-1 flex-col gap-px">
                      <span className="truncate text-sm font-extrabold">{r.note || r.category || KIND_LABEL[r.kind]}</span>
                      <span className="truncate text-xs text-muted">
                        {formatShortDate(r.occurred_on)} · {KIND_LABEL[r.kind] ?? r.kind}
                        {r.category && r.note ? ` · ${r.category}` : ""}
                      </span>
                    </span>
                    <span className={`text-sm font-extrabold whitespace-nowrap ${r.kind === "income" ? "text-positive" : ""}`}>
                      {r.kind === "income" ? "+" : r.kind === "expense" ? "−" : ""}
                      {formatNumber(r.amount)}
                    </span>
                  </>
                );
                return editable(r.kind) ? (
                  <Link
                    key={r.id}
                    href={`/rogzites?id=${r.id}&vissza=${encodeURIComponent(`/kiadasok/kereses?q=${encodeURIComponent(raw)}`)}`}
                    className="flex items-center gap-3 border-t border-line py-2.5 first-of-type:border-t-0"
                  >
                    {body}
                  </Link>
                ) : (
                  <div key={r.id} className="flex items-center gap-3 border-t border-line py-2.5 first-of-type:border-t-0">
                    {body}
                  </div>
                );
              })}
            </section>
          );
        })}
      </main>
    </>
  );
}
