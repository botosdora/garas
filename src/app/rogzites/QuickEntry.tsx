"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { CalendarDays, Coins, CreditCard, Delete, House, LoaderCircle, PencilLine, PiggyBank, Trash2, X } from "lucide-react";
import { showToast } from "@/components/Toast";
import { useConfirm } from "@/components/sheet";
import { CategoryIcon } from "@/components/CategoryIcon";
import { formatNumber, formatShortDate } from "@/lib/format";
import { deleteEntry, saveEntry } from "./actions";

type Category = {
  id: string;
  kind: "expense" | "income";
  name: string;
  icon: string | null;
  subs: { id: string; name: string }[];
};

type Kind = "expense" | "income" | "saving";

export type EntryInitial = {
  id: string;
  kind: Kind;
  amount: number;
  occurredOn: string;
  topId: string | null;
  subId: string | null;
  cash: boolean;
  assetId: string | null;
  goalId: string | null;
  note: string;
};
const KINDS: { kind: Kind; label: string }[] = [
  { kind: "expense", label: "Kiadás" },
  { kind: "income", label: "Bevétel" },
  { kind: "saving", label: "Félretétel" },
];

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "000", "0", "del"];

export function QuickEntry({
  today,
  categories,
  cardAccountId,
  cashAccountId,
  assets,
  goals,
  backTo,
  initial,
  preset,
  quick = [],
}: {
  today: string;
  categories: Category[];
  cardAccountId: string | null;
  cashAccountId: string | null;
  assets: { id: string; name: string }[];
  goals: { id: string; name: string; kind: string }[];
  backTo: string;
  initial: EntryInitial | null;
  preset?: { kind: Kind; goalId: string | null };
  quick?: {
    kind: "expense" | "income";
    topId: string;
    subId: string | null;
    label: string;
    amount: number;
    note: string;
    accountId: string | null;
  }[];
}) {
  const router = useRouter();
  const confirm = useConfirm();
  const [kind, setKind] = useState<Kind>(initial?.kind ?? preset?.kind ?? "expense");
  const [amount, setAmount] = useState(initial ? String(initial.amount) : "");
  const [categoryId, setCategoryId] = useState<string | null>(initial?.topId ?? null);
  const [subId, setSubId] = useState<string | null>(initial?.subId ?? null);
  const [cash, setCash] = useState(initial?.cash ?? false);
  const [date, setDate] = useState(initial?.occurredOn ?? today);
  const [note, setNote] = useState(initial?.note ?? "");
  const [showNote, setShowNote] = useState(false);
  const [assetId, setAssetId] = useState<string | null>(initial?.assetId ?? assets[0]?.id ?? null);
  const [goalId, setGoalId] = useState<string | null>(initial?.goalId ?? preset?.goalId ?? null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const visible = categories.filter((c) => c.kind === kind);
  const current = visible.find((c) => c.id === categoryId) ?? null;
  const n = Number(amount || "0");
  const accountId = cash ? cashAccountId : cardAccountId;
  const asset = assets.find((a) => a.id === assetId);
  const goal = goals.find((g) => g.id === goalId);

  const summary =
    kind === "saving"
      ? `${cash ? "Pénztárcából" : "Folyószámláról"} → ${asset?.name ?? "?"}${goal ? ` · ${goal.name}` : " · Általános"}`
      : [
          current ? current.name + (subId ? ` › ${current.subs.find((s) => s.id === subId)?.name}` : "") : "Válassz kategóriát",
          kind === "expense" ? (cash ? "Készpénz" : "Kártya") : cash ? "Pénztárcába" : "Folyószámlára",
          date === today ? "Ma" : formatShortDate(date),
        ].join(" · ");

  const canSave =
    n > 0 && !!accountId && (kind === "saving" ? !!assetId : !!current) && !pending;

  function press(key: string) {
    setMessage(null);
    setAmount((a) => {
      if (key === "del") return a.slice(0, -1);
      const next = (a === "0" ? "" : a) + key;
      return next.replace(/^0+/, "").length > 9 ? a : next.replace(/^0+(?=\d)/, "");
    });
  }

  function pickKind(k: Kind) {
    setKind(k);
    setCategoryId(null);
    setSubId(null);
    setMessage(null);
  }

  function save() {
    if (!canSave) return;
    startTransition(async () => {
      const res = await saveEntry({
        id: initial?.id ?? null,
        kind,
        amount: n,
        occurredOn: date,
        categoryId: subId ?? current?.id ?? null,
        accountId,
        assetId: kind === "saving" ? assetId : null,
        goalId: kind === "saving" ? goalId : null,
        note,
      });
      if (res.ok) {
        // Mentés után vissza a főoldalra, ott egy rövid üzenet jelzi a sikert.
        showToast(initial ? "Módosítva" : `${KINDS.find((k) => k.kind === kind)?.label} mentve`);
        router.replace(backTo);
      } else {
        setMessage({ ok: false, text: res.error });
      }
    });
  }

  async function remove() {
    if (!initial || pending) return;
    if (!(await confirm({ title: "Törlöd ezt a tételt?", confirmLabel: "Törlés", danger: true }))) return;
    startTransition(async () => {
      const res = await deleteEntry(initial.id);
      if (res.ok) {
        showToast("Törölve");
        router.replace(backTo);
      } else {
        setMessage({ ok: false, text: res.error });
      }
    });
  }

  const chip =
    "flex h-10 shrink-0 items-center gap-1.5 rounded-full border-[1.5px] border-line px-3.5 text-[13px] font-bold";

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col gap-3 px-3 pt-3 pb-4">
      <section className="flex flex-col gap-3.5 rounded-[28px] border border-hero-border bg-hero px-3.5 pt-3.5 pb-[18px] text-hero-ink">
        <div className="flex items-center gap-2">
          <Link
            href={backTo}
            aria-label="Bezárás"
            className="flex size-10 shrink-0 items-center justify-center rounded-full bg-hero-track"
          >
            <X aria-hidden size={18} strokeWidth={2.2} />
          </Link>
          <div role="tablist" aria-label="Tétel típusa" className="flex flex-1 gap-0.5 rounded-full bg-hero-track p-[3px]">
            {KINDS.map((k) => (
              <button
                key={k.kind}
                type="button"
                role="tab"
                aria-selected={kind === k.kind}
                onClick={() => pickKind(k.kind)}
                className={`h-[34px] flex-1 rounded-full text-xs font-extrabold ${
                  kind === k.kind ? "bg-neon text-neon-ink" : "text-hero-muted"
                }`}
              >
                {k.label}
              </button>
            ))}
          </div>
          {initial && (
            <button
              type="button"
              onClick={remove}
              disabled={pending}
              aria-label="Tétel törlése"
              className="flex size-10 shrink-0 items-center justify-center rounded-full bg-hero-track text-[#FF8A80]"
            >
              <Trash2 aria-hidden size={18} strokeWidth={2.2} />
            </button>
          )}
        </div>
        <div className="flex flex-col items-center gap-1.5 pt-1.5" aria-live="polite">
          <span className="font-display text-[46px] leading-none font-semibold tracking-[-0.03em]">
            {formatNumber(n)}
            <span className="ml-2 text-[22px] text-neon">Ft</span>
          </span>
          <span className="text-center text-[13px] font-semibold text-hero-muted">{summary}</span>
        </div>
      </section>

      {kind === "saving" ? (
        <section className="flex flex-col gap-2">
          {assets.length === 0 ? (
            <p className="rounded-2xl bg-card px-4 py-3 text-sm font-semibold text-muted">
              Még nincs megtakarítási eszközöd (pl. állampapír, betét). A Megtakarítások alatt vehetsz fel.
            </p>
          ) : (
            <>
              <span className="px-1 text-xs font-bold text-muted">Hová</span>
              <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
                {assets.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    aria-pressed={assetId === a.id}
                    onClick={() => setAssetId(a.id)}
                    className={`h-10 shrink-0 rounded-full px-3.5 text-[13px] font-bold ${
                      assetId === a.id ? "bg-hero text-hero-ink" : "bg-card"
                    }`}
                  >
                    {a.name}
                  </button>
                ))}
              </div>
              <span className="px-1 pt-1 text-xs font-bold text-muted">Melyik célra</span>
              <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
                {[{ id: null, name: "Általános", kind: "simple" }, ...goals].map((g) => (
                  <button
                    key={g.id ?? "altalanos"}
                    type="button"
                    aria-pressed={goalId === g.id}
                    onClick={() => setGoalId(g.id)}
                    className={`flex h-10 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-bold ${
                      goalId === g.id ? "bg-accent text-white" : "bg-accent-soft"
                    }`}
                  >
                    {g.kind === "house" ? <House aria-hidden size={15} /> : <PiggyBank aria-hidden size={15} />}
                    {g.name}
                  </button>
                ))}
              </div>
            </>
          )}
        </section>
      ) : (
        <>
          {quick.some((q) => q.kind === kind) && (
            <section aria-label="Gyakori tételek" className="no-scrollbar -mx-3 flex gap-1.5 overflow-x-auto px-3">
              {quick
                .filter((q) => q.kind === kind)
                .map((q) => (
                  <button
                    key={`${q.subId ?? q.topId}-${q.amount}-${q.note}`}
                    type="button"
                    onClick={() => {
                      setCategoryId(q.topId);
                      setSubId(q.subId);
                      setAmount(String(q.amount));
                      setNote(q.note);
                      setCash(Boolean(cashAccountId) && q.accountId === cashAccountId);
                      setMessage(null);
                    }}
                    className="flex h-9 shrink-0 items-center gap-1.5 rounded-full border-[1.5px] border-dashed border-line px-3 text-xs font-bold"
                  >
                    <span className="text-muted">↻</span>
                    {q.label}
                    {q.note ? ` · ${q.note}` : ""} · {formatNumber(q.amount)}
                  </button>
                ))}
            </section>
          )}
          <section className="grid grid-cols-5 gap-x-1 gap-y-1.5">
            {visible.map((c) => {
              const on = c.id === categoryId;
              return (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => {
                    setCategoryId(c.id);
                    setSubId(null);
                    setMessage(null);
                  }}
                  className="flex flex-col items-center gap-1.5 py-1"
                >
                  <span
                    className={`flex size-[52px] items-center justify-center rounded-[18px] ${
                      on ? "bg-hero text-neon" : "bg-card text-ink"
                    }`}
                  >
                    <CategoryIcon name={c.icon} />
                  </span>
                  <span className="text-center text-[11px] leading-tight font-bold">{c.name}</span>
                </button>
              );
            })}
          </section>
          <section className="no-scrollbar flex min-h-10 gap-1.5 overflow-x-auto">
            {current?.subs.map((s) => (
              <button
                key={s.id}
                type="button"
                aria-pressed={subId === s.id}
                onClick={() => setSubId(subId === s.id ? null : s.id)}
                className={`h-9 shrink-0 rounded-full px-3.5 text-[13px] font-bold ${
                  subId === s.id ? "bg-accent text-white" : "bg-accent-soft"
                }`}
              >
                {s.name}
              </button>
            ))}
          </section>
        </>
      )}

      <section className="flex flex-wrap gap-1.5">
        {cashAccountId && (
          <button type="button" onClick={() => setCash(!cash)} className={chip}>
            {cash ? <Coins aria-hidden size={16} /> : <CreditCard aria-hidden size={16} />}
            {kind === "expense" ? (cash ? "Készpénz" : "Kártya") : cash ? "Pénztárca" : "Folyószámla"}
          </button>
        )}
        <label className={`${chip} relative`}>
          <CalendarDays aria-hidden size={16} />
          {date === today ? "Ma" : formatShortDate(date)}
          <input
            type="date"
            value={date}
            max={today}
            onChange={(e) => e.target.value && setDate(e.target.value)}
            aria-label="Dátum"
            className="absolute inset-0 cursor-pointer opacity-0"
          />
        </label>
        {showNote ? (
          <input
            autoFocus
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Megjegyzés"
            maxLength={500}
            className={`${chip} min-w-0 flex-1 bg-transparent font-semibold outline-none focus:border-accent`}
          />
        ) : (
          <button type="button" onClick={() => setShowNote(true)} className={`${chip} flex-1 font-semibold text-faint`}>
            <PencilLine aria-hidden size={16} />
            {note || "Megjegyzés"}
          </button>
        )}
      </section>

      <section className="grid flex-1 grid-cols-3 gap-1" style={{ minHeight: 240 }}>
        {KEYS.map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => press(k)}
            aria-label={k === "del" ? "Törlés" : k}
            className="flex items-center justify-center rounded-2xl font-display text-[22px] font-medium active:bg-card"
          >
            {k === "del" ? <Delete aria-hidden size={24} /> : k}
          </button>
        ))}
      </section>

      <div className="relative">
        {message && (
          <p
            role={message.ok ? "status" : "alert"}
            className={`absolute inset-x-0 -top-7 text-center text-sm font-bold ${message.ok ? "text-positive" : "text-danger"}`}
          >
            {message.text}
          </p>
        )}
      </div>
      <button
        type="button"
        onClick={save}
        disabled={!canSave}
        aria-busy={pending}
        className={`flex h-[58px] shrink-0 items-center justify-center gap-2 rounded-[20px] text-base font-extrabold transition-colors ${
          canSave || pending ? "bg-neon text-neon-ink" : "bg-line text-faint"
        }`}
      >
        {pending ? (
          <>
            <LoaderCircle aria-hidden size={20} strokeWidth={2.6} className="animate-spin" />
            Mentés…
          </>
        ) : n === 0
            ? "Írj be egy összeget"
            : kind !== "saving" && !current
              ? "Válassz kategóriát"
              : initial
                ? "Módosítás mentése"
                : "Mentés"}
      </button>
    </div>
  );
}
