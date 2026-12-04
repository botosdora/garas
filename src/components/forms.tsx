"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, Check, ChevronDown, LoaderCircle, X } from "lucide-react";
import { useFormStatus } from "react-dom";
import { showToast } from "@/components/Toast";
import { useSheetClose } from "@/components/sheet";
import { formatNumber } from "@/lib/format";

// Űrlapok a Megtakarítások (és később a Fiókom) képernyőihez.

export type ActionState = { error?: string; done?: string; to?: string };
type Action = (prev: ActionState, form: FormData) => Promise<ActionState>;

/** Szerveroldali művelet + siker után üzenet és továbblépés. */
export function ActionForm({
  action,
  children,
  className = "flex flex-col gap-4",
  onDone,
}: {
  action: Action;
  children: React.ReactNode;
  className?: string;
  onDone?: () => void;
}) {
  const router = useRouter();
  const closeSheet = useSheetClose();
  const [state, formAction] = useActionState(action, {});
  useEffect(() => {
    if (!state.done) return;
    showToast(state.done);
    if (state.to) router.replace(state.to);
    else router.refresh();
    onDone?.();
    closeSheet?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- csak új válaszra fusson
  }, [state, router]);
  return (
    <form action={formAction} className={className}>
      {children}
      {state.error && (
        <p role="alert" className="rounded-2xl bg-danger/10 px-4 py-3 text-sm font-semibold text-danger">
          {state.error}
        </p>
      )}
    </form>
  );
}

export function Submit({ children, variant = "neon" }: { children: React.ReactNode; variant?: "neon" | "ghost" | "danger" }) {
  const { pending } = useFormStatus();
  const look =
    variant === "neon"
      ? "h-14 bg-neon text-neon-ink text-base"
      : variant === "danger"
        ? "h-12 border-[1.5px] border-line text-danger text-sm"
        : "h-12 border-[1.5px] border-line text-sm";
  return (
    <button
      type="submit"
      disabled={pending}
      aria-busy={pending}
      className={`flex items-center justify-center gap-2 rounded-[20px] font-extrabold ${look}`}
    >
      {pending && <LoaderCircle aria-hidden size={18} strokeWidth={2.6} className="animate-spin" />}
      {children}
    </button>
  );
}

const inputCls =
  "h-12 w-full rounded-2xl border-[1.5px] border-line bg-card px-4 text-[15px] font-semibold text-ink outline-none placeholder:font-medium placeholder:text-faint focus:border-accent";

export function Label({ text, hint, children }: { text: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[13px] font-bold">{text}</span>
      {children}
      {hint && <span className="text-xs text-muted">{hint}</span>}
    </label>
  );
}

/** Kapszula-választó csoport felirattal (nem <label>, mert több gombot fog össze). */
export function FieldGroup({ text, children }: { text: string; children: React.ReactNode }) {
  return (
    <div role="group" aria-label={text} className="flex flex-col gap-1.5">
      <span aria-hidden className="text-[13px] font-bold">
        {text}
      </span>
      {children}
    </div>
  );
}

export function TextInput({
  name,
  defaultValue,
  placeholder,
  required,
  type = "text",
  max,
}: {
  name: string;
  defaultValue?: string | number | null;
  placeholder?: string;
  required?: boolean;
  type?: string;
  max?: string;
}) {
  return (
    <input
      name={name}
      type={type}
      max={max}
      defaultValue={defaultValue ?? undefined}
      placeholder={placeholder}
      required={required}
      className={inputCls}
    />
  );
}

/** Forintösszeg: gépelés közben ezres tagolással, a szerver számjegyeket kap. */
export function MoneyInput({
  name,
  defaultValue,
  placeholder = "0",
  required,
  suffix = "Ft",
}: {
  name: string;
  defaultValue?: number | null;
  placeholder?: string;
  required?: boolean;
  suffix?: string;
}) {
  const [value, setValue] = useState(defaultValue ? formatNumber(defaultValue) : "");
  return (
    <div className="relative">
      <input
        inputMode="numeric"
        autoComplete="off"
        value={value}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, "").replace(/^0+(?=\d)/, "").slice(0, 10);
          setValue(digits ? formatNumber(Number(digits)) : "");
        }}
        placeholder={placeholder}
        required={required}
        className={`${inputCls} pr-12`}
      />
      <input type="hidden" name={name} value={value.replace(/\D/g, "")} />
      <span className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-sm font-bold text-faint">
        {suffix}
      </span>
    </div>
  );
}

export function Select({
  name,
  options,
  defaultValue,
}: {
  name: string;
  options: { value: string; label: string }[];
  defaultValue?: string | null;
}) {
  return (
    <div className="relative">
      <select name={name} defaultValue={defaultValue ?? options[0]?.value} className={`${inputCls} appearance-none pr-11`}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown
        aria-hidden
        size={18}
        strokeWidth={2.6}
        className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-faint"
      />
    </div>
  );
}

/** Kapszula-választó (rádiógombok) */
export function Chips({
  name,
  options,
  defaultValue,
  onChange,
}: {
  name: string;
  options: { value: string; label: string }[];
  defaultValue?: string;
  onChange?: (v: string) => void;
}) {
  const [value, setValue] = useState(defaultValue ?? options[0]?.value);
  return (
    <div role="radiogroup" className="flex flex-wrap gap-1.5">
      {options.map((o) => (
        <label
          key={o.value}
          className={`flex h-10 cursor-pointer items-center gap-1.5 rounded-full border-[1.5px] px-3.5 text-[13px] font-bold has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent ${
            value === o.value ? "border-ink bg-ink text-bg" : "border-line text-ink"
          }`}
        >
          <input
            type="radio"
            name={name}
            value={o.value}
            checked={value === o.value}
            onChange={() => {
              setValue(o.value);
              onChange?.(o.value);
            }}
            className="sr-only"
          />
          {value === o.value && <Check aria-hidden size={15} strokeWidth={3} />}
          {o.label}
        </label>
      ))}
    </div>
  );
}

const HU_MONTHS = ["jan.", "febr.", "márc.", "ápr.", "máj.", "jún.", "júl.", "aug.", "szept.", "okt.", "nov.", "dec."];
function huDate(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return `${y}. ${HU_MONTHS[m - 1]} ${d}.`;
}

/**
 * Dátumválasztó magyar kijelzéssel. A natív naptár nyílik meg (átlátszó mező a kapszula
 * fölött), de a kiírás mindig „2027. márc. 15.” formájú. `quick`: „Ma” / „Tegnap” gombok.
 */
export function DateField({
  name,
  defaultValue,
  max,
  optional,
  quick,
  today,
}: {
  name: string;
  defaultValue?: string | null;
  max?: string;
  optional?: boolean;
  quick?: boolean;
  today?: string;
}) {
  const [value, setValue] = useState(defaultValue ?? "");
  const yesterday = (() => {
    if (!today) return "";
    const d = new Date(`${today}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() - 1);
    return d.toISOString().slice(0, 10);
  })();
  const chip = (on: boolean) =>
    `flex h-10 items-center gap-1.5 rounded-full border-[1.5px] px-3.5 text-[13px] font-bold ${
      on ? "border-ink bg-ink text-bg" : "border-line"
    }`;
  const custom = value && value !== today && value !== yesterday;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <input type="hidden" name={name} value={value} />
      {quick && today && (
        <>
          <button type="button" onClick={() => setValue(today)} className={chip(value === today)}>
            Ma
          </button>
          <button type="button" onClick={() => setValue(yesterday)} className={chip(value === yesterday)}>
            Tegnap
          </button>
        </>
      )}
      <label className={`relative cursor-pointer ${chip(Boolean(quick ? custom : value))}`}>
        <CalendarDays aria-hidden size={16} />
        {value && (!quick || custom) ? huDate(value) : quick ? "Másik nap" : "Válassz dátumot"}
        <input
          type="date"
          value={value}
          max={max}
          onChange={(e) => setValue(e.target.value)}
          aria-label="Dátum"
          className="absolute inset-0 cursor-pointer opacity-0"
        />
      </label>
      {optional && value && (
        <button
          type="button"
          onClick={() => setValue("")}
          aria-label="Dátum törlése"
          className="flex size-10 items-center justify-center rounded-full bg-soft text-muted"
        >
          <X aria-hidden size={16} />
        </button>
      )}
    </div>
  );
}
