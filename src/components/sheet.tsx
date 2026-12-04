"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Ellipsis, LoaderCircle, X } from "lucide-react";
import { showToast } from "@/components/Toast";
import type { ActionState } from "@/components/forms";

// Alulról felcsúszó panel (a natív <dialog> elemre épül: Esc, fókusz, háttér kezelése).

const SheetContext = createContext<{ close: () => void } | null>(null);
/** A panelen belül: bezárja a panelt (pl. sikeres mentés után). */
export function useSheetClose() {
  return useContext(SheetContext)?.close;
}

export function Sheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      aria-label={title}
      className="sheet m-0 mt-auto w-full max-w-none border-0 bg-transparent p-0 text-ink backdrop:bg-black/40 sm:mx-auto sm:max-w-[480px]"
    >
      <div className="relative mx-auto flex max-h-[85dvh] w-full max-w-[480px] flex-col rounded-t-[28px] bg-card pb-[max(16px,env(safe-area-inset-bottom))]">
        <div className="flex items-center gap-2 px-5 pt-3 pb-1">
          <span aria-hidden className="absolute left-1/2 top-2 h-1 w-10 -translate-x-1/2 rounded-full bg-line" />
          <h2 className="min-w-0 flex-1 truncate pt-2 text-[17px] font-extrabold">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Bezárás"
            className="mt-2 flex size-9 flex-none items-center justify-center rounded-full bg-soft"
          >
            <X aria-hidden size={18} strokeWidth={2.4} />
          </button>
        </div>
        <div className="overflow-y-auto px-5 pt-2 pb-2">
          <SheetContext.Provider value={{ close: onClose }}>{open && children}</SheetContext.Provider>
        </div>
      </div>
    </dialog>
  );
}

/** Gomb, ami egy panelt nyit a megadott tartalommal. */
export function SheetButton({
  title,
  children,
  className,
  label,
}: {
  title: string;
  children: React.ReactNode;
  className?: string;
  label: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className}>
        {label}
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={title}>
        {children}
      </Sheet>
    </>
  );
}

// --- Megerősítés ------------------------------------------------------------------------

type ConfirmOptions = { title: string; body?: string; confirmLabel?: string; danger?: boolean };
const ConfirmContext = createContext<((o: ConfirmOptions) => Promise<boolean>) | null>(null);

/** Megerősítő panel bárhonnan: `const confirm = useConfirm(); if (await confirm({...}))`. */
export function useConfirm() {
  const ctx = useContext(ConfirmContext);
  return ctx ?? (async (o: ConfirmOptions) => window.confirm(o.title));
}

export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<(ConfirmOptions & { resolve: (v: boolean) => void }) | null>(null);
  const ask = useCallback(
    (o: ConfirmOptions) => new Promise<boolean>((resolve) => setState({ ...o, resolve })),
    [],
  );
  const finish = (v: boolean) => {
    state?.resolve(v);
    setState(null);
  };
  return (
    <ConfirmContext.Provider value={ask}>
      {children}
      <Sheet open={state !== null} onClose={() => finish(false)} title={state?.title}>
        {state && (
          <div className="flex flex-col gap-4 pb-1">
            {state.body && <p className="text-sm leading-relaxed text-muted">{state.body}</p>}
            <div className="flex gap-2">
              <button type="button" onClick={() => finish(false)} className="h-12 flex-1 rounded-[18px] bg-soft text-sm font-extrabold">
                Mégse
              </button>
              <button
                type="button"
                autoFocus
                onClick={() => finish(true)}
                className={`h-12 flex-1 rounded-[18px] text-sm font-extrabold ${
                  state.danger ? "bg-danger text-white" : "bg-neon text-neon-ink"
                }`}
              >
                {state.confirmLabel ?? "Rendben"}
              </button>
            </div>
          </div>
        )}
      </Sheet>
    </ConfirmContext.Provider>
  );
}

// --- „⋯” menü ----------------------------------------------------------------------------

/** A fejléc jobb oldalán „⋯” gomb, ami egy műveleti panelt nyit. */
export function MoreMenu({ title = "Műveletek", children }: { title?: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="További műveletek"
        className="flex size-11 shrink-0 items-center justify-center rounded-full border border-card-border bg-card"
      >
        <Ellipsis aria-hidden size={20} strokeWidth={2.6} />
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={title}>
        <div className="flex flex-col pb-1">{children}</div>
      </Sheet>
    </>
  );
}

const rowCls =
  "flex w-full items-center gap-3 border-t border-line py-3.5 text-left text-[15px] font-bold first:border-t-0 disabled:opacity-50";

/** Menüsor, ami egy újabb panelt nyit (pl. „Beállítások”). */
export function MenuSheetRow({
  icon,
  label,
  title,
  children,
}: {
  icon?: React.ReactNode;
  label: string;
  title?: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={rowCls}>
        {icon}
        {label}
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={title ?? label}>
        {children}
      </Sheet>
    </>
  );
}

/** Menüsor hivatkozással. */
export function MenuLinkRow({ icon, label, href }: { icon?: React.ReactNode; label: string; href: string }) {
  const router = useRouter();
  const close = useSheetClose();
  return (
    <button
      type="button"
      onClick={() => {
        close?.();
        router.push(href);
      }}
      className={rowCls}
    >
      {icon}
      {label}
    </button>
  );
}

/**
 * Veszélyes művelet (pl. törlés) megerősítéssel. A szerveroldali műveletet a megadott
 * mezőkkel hívja; siker után üzenet és továbblépés (vagy frissítés).
 */
export function DangerAction({
  action,
  fields,
  label,
  icon,
  confirmTitle,
  confirmBody,
  confirmLabel = "Törlés",
  variant = "row",
  disabledHint,
}: {
  action: (prev: ActionState, form: FormData) => Promise<ActionState>;
  fields: Record<string, string>;
  label: string;
  icon?: React.ReactNode;
  confirmTitle: string;
  confirmBody?: string;
  confirmLabel?: string;
  variant?: "row" | "link";
  disabledHint?: string;
}) {
  const confirm = useConfirm();
  const router = useRouter();
  const close = useSheetClose();
  const [pending, start] = useTransition();
  async function run() {
    if (!(await confirm({ title: confirmTitle, body: confirmBody, confirmLabel, danger: true }))) return;
    start(async () => {
      const fd = new FormData();
      for (const [k, v] of Object.entries(fields)) fd.set(k, v);
      const res = await action({}, fd);
      if (res.error) {
        showToast(res.error);
        return;
      }
      close?.();
      if (res.done) showToast(res.done);
      if (res.to) router.replace(res.to);
      else router.refresh();
    });
  }
  if (variant === "link")
    return (
      <button type="button" onClick={run} disabled={pending} className="self-start text-xs font-bold text-danger">
        {pending ? "Törlés…" : label}
      </button>
    );
  return (
    <div className="flex flex-col">
      <button type="button" onClick={run} disabled={pending || Boolean(disabledHint)} className={`${rowCls} text-danger`}>
        {pending ? <LoaderCircle aria-hidden size={18} className="animate-spin" /> : icon}
        {label}
      </button>
      {disabledHint && <span className="-mt-2 pb-3 pl-8 text-xs text-muted">{disabledHint}</span>}
    </div>
  );
}
