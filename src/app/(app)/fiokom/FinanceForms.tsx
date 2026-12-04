"use client";

import { useState } from "react";
import { ActionForm, Chips, FieldGroup, Label, MoneyInput, Select, Submit, TextInput } from "@/components/forms";
import { CategoryIcon } from "@/components/CategoryIcon";
import { formatFt } from "@/lib/format";
import {
  archiveCategory,
  createRecurring,
  endRecurring,
  saveBudget,
  saveCategory,
  saveMonthStart,
  saveName,
  toggleSkip,
  updateRecurring,
} from "./finance-actions";

type Opt = { value: string; label: string };
const card = "flex flex-col gap-4 rounded-[28px] border border-card-border bg-card p-5";
const DAYS = Array.from({ length: 31 }, (_, i) => ({ value: String(i + 1), label: `${i + 1}.` }));

function DangerButton({ confirm, children }: { confirm: string; children: React.ReactNode }) {
  return (
    <div
      onClickCapture={(e) => {
        if ((e.target as HTMLElement).closest("button") && !window.confirm(confirm)) {
          e.preventDefault();
          e.stopPropagation();
        }
      }}
    >
      <Submit variant="danger">{children}</Submit>
    </div>
  );
}

// --- Rendszeres tételek -----------------------------------------------------------------

export function RecurringCreateForm({
  kind,
  categories,
  accounts,
}: {
  kind: "income" | "expense";
  categories: Opt[];
  accounts: Opt[];
}) {
  return (
    <ActionForm action={createRecurring} className={card}>
      <input type="hidden" name="kind" value={kind} />
      <Label text="Megnevezés">
        <TextInput name="name" required placeholder={kind === "income" ? "pl. Fizetés" : "pl. Albérlet, Netflix"} />
      </Label>
      <Label text="Összeg">
        <MoneyInput name="amount" required />
      </Label>
      <Label text={kind === "income" ? "A hónap hányadik napján jön?" : "A hónap hányadik napján megy le?"} hint="Rövidebb hónapban az utolsó napra esik.">
        <Select name="day" options={DAYS} defaultValue="1" />
      </Label>
      <Label text="Kategória">
        <Select name="category_id" options={[{ value: "", label: "Nincs" }, ...categories]} defaultValue={categories[0]?.value} />
      </Label>
      <Label text={kind === "income" ? "Hová érkezik?" : "Honnan megy?"}>
        <Select name="account_id" options={accounts} />
      </Label>
      <FieldGroup text="Mikortól számoljak vele?">
        <Chips
          name="start"
          defaultValue="this"
          options={[
            { value: "this", label: "Már ebben a hónapban" },
            { value: "next", label: "Jövő hónaptól" },
          ]}
        />
      </FieldGroup>
      <Submit>Mentés</Submit>
    </ActionForm>
  );
}

export function RecurringEditForm({
  item,
  categories,
  accounts,
}: {
  item: { id: string; name: string; amount: number; day: number; categoryId: string | null; accountId: string | null };
  categories: Opt[];
  accounts: Opt[];
}) {
  const [amountChanged, setAmountChanged] = useState(false);
  return (
    <ActionForm action={updateRecurring} className={card}>
      <input type="hidden" name="id" value={item.id} />
      <Label text="Megnevezés">
        <TextInput name="name" required defaultValue={item.name} />
      </Label>
      <div
        onInput={(e) => {
          const v = Number(((e.target as HTMLInputElement).value || "").replace(/\D/g, ""));
          setAmountChanged(v !== item.amount);
        }}
      >
        <Label text="Összeg">
          <MoneyInput name="amount" defaultValue={item.amount} required />
        </Label>
      </div>
      {amountChanged && (
        <FieldGroup text="Mire vonatkozzon az új összeg?">
          <Chips
            name="mode"
            defaultValue="from_now"
            options={[
              { value: "from_now", label: "Csak mostantól" },
              { value: "always", label: "Minden hónapban" },
            ]}
          />
          <span className="text-xs text-muted">
            „Csak mostantól”: árváltozás, a korábbi hónapok a régi összeggel maradnak. „Minden hónapban”: elírás javítása,
            visszamenőleg is az új összeg számít.
          </span>
        </FieldGroup>
      )}
      <Label text="A hónap hányadik napján?">
        <Select name="day" options={DAYS} defaultValue={String(item.day)} />
      </Label>
      <Label text="Kategória">
        <Select name="category_id" options={[{ value: "", label: "Nincs" }, ...categories]} defaultValue={item.categoryId ?? ""} />
      </Label>
      <Label text="Számla">
        <Select name="account_id" options={accounts} defaultValue={item.accountId} />
      </Label>
      <Submit>Mentés</Submit>
    </ActionForm>
  );
}

export function SkipForm({ id, month, skipped, label }: { id: string; month: string; skipped: boolean; label: string }) {
  return (
    <ActionForm action={toggleSkip}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="month" value={month} />
      <input type="hidden" name="skip" value={skipped ? "0" : "1"} />
      <Submit variant="ghost">{skipped ? `Mégis legyen ${label}` : `${label[0].toUpperCase()}${label.slice(1)} kihagyom`}</Submit>
    </ActionForm>
  );
}

export function EndRecurringForm({ id }: { id: string }) {
  return (
    <ActionForm action={endRecurring}>
      <input type="hidden" name="id" value={id} />
      <DangerButton confirm="Biztosan megszünteted? Mostantól nem jelenik meg, a korábbi hónapok megmaradnak.">
        Megszüntetem
      </DangerButton>
    </ActionForm>
  );
}

// --- Kategóriák és keretek ---------------------------------------------------------------

export function IconPicker({ name, icons, defaultValue }: { name: string; icons: string[]; defaultValue?: string | null }) {
  const [value, setValue] = useState(defaultValue ?? "dots");
  return (
    <div role="radiogroup" aria-label="Ikon" className="grid grid-cols-7 gap-1.5">
      {icons.map((i) => (
        <label
          key={i}
          className={`flex aspect-square cursor-pointer items-center justify-center rounded-[14px] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent ${
            value === i ? "bg-ink text-bg" : "bg-soft"
          }`}
        >
          <input type="radio" name={name} value={i} checked={value === i} onChange={() => setValue(i)} className="sr-only" aria-label={i} />
          <CategoryIcon name={i} size={20} />
        </label>
      ))}
    </div>
  );
}

export function CategoryForm({
  id,
  parentId,
  kind,
  name,
  icon,
  icons,
  submit = "Mentés",
}: {
  id?: string;
  parentId?: string;
  kind: "expense" | "income";
  name?: string;
  icon?: string | null;
  icons?: string[];
  submit?: string;
}) {
  return (
    <ActionForm action={saveCategory} className="flex flex-col gap-4">
      {id && <input type="hidden" name="id" value={id} />}
      {parentId && <input type="hidden" name="parent_id" value={parentId} />}
      <input type="hidden" name="kind" value={kind} />
      <Label text="Név">
        <TextInput name="name" required defaultValue={name} placeholder={parentId ? "pl. Étterem" : "pl. Háziállat"} />
      </Label>
      {icons && (
        <FieldGroup text="Ikon">
          <IconPicker name="icon" icons={icons} defaultValue={icon} />
        </FieldGroup>
      )}
      <Submit variant={id ? "ghost" : "neon"}>{submit}</Submit>
    </ActionForm>
  );
}

export function ArchiveCategoryForm({ id, isSub }: { id: string; isSub: boolean }) {
  return (
    <ActionForm action={archiveCategory}>
      <input type="hidden" name="id" value={id} />
      <DangerButton
        confirm={
          isSub
            ? "Biztosan törlöd az alkategóriát? A régi tételek megmaradnak."
            : "Biztosan törlöd a kategóriát az alkategóriáival együtt? A régi tételek megmaradnak."
        }
      >
        {isSub ? "Alkategória törlése" : "Kategória törlése"}
      </DangerButton>
    </ActionForm>
  );
}

export function BudgetForm({ categoryId, budget, spent }: { categoryId: string; budget: number | null; spent: number }) {
  return (
    <ActionForm action={saveBudget} className="flex flex-col gap-3">
      <input type="hidden" name="category_id" value={categoryId} />
      <Label text="Havi keret" hint={`Ebben a hónapban eddig ${formatFt(spent)} ment el (a rendszeresekkel együtt). Üresen hagyva nincs keret.`}>
        <MoneyInput name="amount" defaultValue={budget} />
      </Label>
      {budget !== null && (
        <FieldGroup text="Mire vonatkozzon?">
          <Chips
            name="mode"
            defaultValue="from_now"
            options={[
              { value: "from_now", label: "Csak mostantól" },
              { value: "always", label: "Minden hónapra" },
            ]}
          />
        </FieldGroup>
      )}
      <Submit variant="ghost">Keret mentése</Submit>
    </ActionForm>
  );
}

// --- Fiók ----------------------------------------------------------------------------------

export function MonthStartForm({ day }: { day: number }) {
  return (
    <ActionForm action={saveMonthStart} className="flex flex-col gap-3">
      <Label
        text="Melyik napon kezdődjön a hónap?"
        hint="Ha pl. 10-én jön a fizetésed, érdemes 10-ére állítani: így a keretek és a „szabadon költhető” a fizetéstől fizetésig számolnak."
      >
        <Select
          name="day"
          defaultValue={String(day)}
          options={Array.from({ length: 28 }, (_, i) => ({ value: String(i + 1), label: `Minden hónap ${i + 1}-${i + 1 === 1 ? "je" : [2, 3, 6, 8, 13, 16, 18, 20, 23, 26, 28].includes(i + 1) ? "a" : "e"}` }))}
        />
      </Label>
      <Submit variant="ghost">Mentés</Submit>
    </ActionForm>
  );
}

export function NameForm({ name }: { name: string }) {
  return (
    <ActionForm action={saveName} className="flex flex-col gap-3">
      <Label text="Név">
        <TextInput name="full_name" defaultValue={name} placeholder="Ahogy szólíthatlak" />
      </Label>
      <Submit variant="ghost">Mentés</Submit>
    </ActionForm>
  );
}
