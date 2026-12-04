"use client";

import { useState } from "react";
import { ActionForm, Label, MoneyInput, Submit } from "@/components/forms";
import { reconcile } from "./actions";

export function ReconcileButton({ accountId, name }: { accountId: string; name: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="h-[26px] rounded-full border-[1.5px] border-line px-2.5 text-[11px] font-extrabold"
      >
        {open ? "Mégse" : "Egyeztetés"}
      </button>
      {open && (
        <div className="basis-full pt-2">
          <ActionForm action={reconcile} onDone={() => setOpen(false)} className="flex flex-col gap-3 rounded-2xl bg-soft p-3">
            <input type="hidden" name="account_id" value={accountId} />
            <Label
              text={`Mennyi van most valójában (${name})?`}
              hint="Nézd meg a bankban vagy a pénztárcádban. Az eltérést egyeztetésként rögzítem, így az app újra a valós összeget mutatja."
            >
              <MoneyInput name="actual" required />
            </Label>
            <label className="flex items-center gap-2 text-xs font-semibold text-muted">
              <input type="checkbox" name="negative" className="size-4 accent-[var(--accent)]" />
              Mínuszban van (pl. hitelkeret)
            </label>
            <Submit variant="ghost">Egyeztetés mentése</Submit>
          </ActionForm>
        </div>
      )}
    </>
  );
}
