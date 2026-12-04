"use client";

import { ActionForm, DateField, FieldGroup, Label, MoneyInput, Select, Submit, TextInput } from "@/components/forms";
import { DangerAction } from "@/components/sheet";
import { formatNumber, formatShortDate } from "@/lib/format";
import { deleteTransfer, transfer } from "./actions";

type Opt = { value: string; label: string };

export function TransferForm({
  accounts,
  today,
  recent,
}: {
  accounts: (Opt & { kind: string })[];
  today: string;
  recent: { id: string; date: string; amount: number; from: string; to: string; note: string | null }[];
}) {
  const checking = accounts.find((a) => a.kind === "checking")?.value ?? accounts[0]?.value;
  const cash = accounts.find((a) => a.kind === "cash")?.value ?? accounts[1]?.value;
  return (
    <div className="flex flex-col gap-5 pb-2">
      <ActionForm action={transfer} className="flex flex-col gap-4">
        <p className="text-xs leading-relaxed text-muted">
          Pl. készpénzfelvétel az automatából, vagy ha a pénztárcából befizetsz a számlára. A vagyonod nem változik,
          csak az, hogy hol van a pénz.
        </p>
        <Label text="Honnan">
          <Select name="from" options={accounts} defaultValue={checking} />
        </Label>
        <Label text="Hová">
          <Select name="to" options={accounts} defaultValue={cash} />
        </Label>
        <Label text="Összeg">
          <MoneyInput name="amount" required />
        </Label>
        <FieldGroup text="Dátum">
          <DateField name="date" quick today={today} defaultValue={today} max={today} />
        </FieldGroup>
        <Label text="Megjegyzés (nem kötelező)">
          <TextInput name="note" placeholder="pl. automata" />
        </Label>
        <Submit>Átvezetés rögzítése</Submit>
      </ActionForm>
      {recent.length > 0 && (
        <div className="flex flex-col">
          <span className="pb-1 text-xs font-extrabold text-muted">Legutóbbi átvezetések</span>
          {recent.map((t) => (
            <div key={t.id} className="flex items-center gap-3 border-t border-line py-2.5 first-of-type:border-t-0">
              <span className="flex min-w-0 flex-1 flex-col gap-px">
                <span className="truncate text-sm font-bold">
                  {t.from} → {t.to}
                </span>
                <span className="truncate text-xs text-muted">
                  {formatShortDate(t.date)}
                  {t.note ? ` · ${t.note}` : ""}
                </span>
              </span>
              <span className="text-sm font-extrabold">{formatNumber(t.amount)}</span>
              <DangerAction
                action={deleteTransfer}
                fields={{ id: t.id }}
                variant="link"
                label="Törlés"
                confirmTitle="Törlöd ezt az átvezetést?"
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
