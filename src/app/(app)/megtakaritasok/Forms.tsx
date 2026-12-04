"use client";

import { useState } from "react";
import { ActionForm, Chips, FieldGroup, Label, MoneyInput, Select, Submit, TextInput } from "@/components/forms";
import { formatFt } from "@/lib/format";
import {
  archiveAsset,
  archiveGoal,
  createAsset,
  createGoal,
  reallocate,
  updateAsset,
  updateGoal,
  withdraw,
} from "./actions";

type Opt = { value: string; label: string };
const card = "flex flex-col gap-4 rounded-[28px] border border-card-border bg-card p-5";

export function AssetCreateForm({ goals }: { goals: Opt[] }) {
  const [kind, setKind] = useState("government_bond");
  return (
    <ActionForm action={createAsset} className={card}>
      <FieldGroup text="Típus">
        <Chips
          name="kind"
          defaultValue={kind}
          onChange={setKind}
          options={[
            { value: "government_bond", label: "Állampapír" },
            { value: "deposit", label: "Bankbetét" },
            { value: "cash", label: "Készpénz" },
            { value: "other", label: "Egyéb" },
          ]}
        />
      </FieldGroup>
      <Label text="Megnevezés">
        <TextInput name="name" required placeholder={kind === "government_bond" ? "pl. PMÁP 2029" : "pl. Lekötött betét"} />
      </Label>
      {(kind === "government_bond" || kind === "deposit") && (
        <Label text="Lejárat (nem kötelező)">
          <TextInput name="maturity" type="date" />
        </Label>
      )}
      <Label text="Mennyi van most rajta?" hint="Ha most indulsz, ide írd a meglévő összeget. Nem vonódik le a folyószámládról.">
        <MoneyInput name="opening" />
      </Label>
      {goals.length > 0 && (
        <Label text="Melyik célra szánod ezt az összeget?">
          <Select name="goal_id" options={[{ value: "", label: "Általános (nincs célja)" }, ...goals]} />
        </Label>
      )}
      <Submit>Mentés</Submit>
    </ActionForm>
  );
}

export function GoalCreateForm({ hasHouse }: { hasHouse: boolean }) {
  const [kind, setKind] = useState("simple");
  return (
    <ActionForm action={createGoal} className={card}>
      {!hasHouse && (
        <FieldGroup text="Milyen cél?">
          <Chips
            name="kind"
            defaultValue="simple"
            onChange={setKind}
            options={[
              { value: "simple", label: "Egyszerű cél" },
              { value: "house", label: "Ház / lakás" },
            ]}
          />
        </FieldGroup>
      )}
      {kind === "simple" ? (
        <>
          <Label text="Név">
            <TextInput name="name" required placeholder="pl. Vésztartalék, Nyaralás" />
          </Label>
          <Label text="Célösszeg">
            <MoneyInput name="target" required />
          </Label>
        </>
      ) : (
        <>
          <input type="hidden" name="name" value="Ház" />
          <Label text="Várható vételár">
            <MoneyInput name="price" required />
          </Label>
          <Label text="Önerő aránya" hint="Általában legalább 20%. Később bármikor átírhatod.">
            <MoneyInput name="down_pct" defaultValue={20} suffix="%" />
          </Label>
          <p className="rounded-2xl bg-soft px-4 py-3 text-xs leading-relaxed text-muted">
            A célösszeg az önerő és a járulékos költségek (illeték, ügyvéd…) összege lesz. A költségek javasolt listáját
            betöltöm, a cél oldalán átírhatod.
          </p>
        </>
      )}
      <Label text="Havonta ennyit tennék félre (nem kötelező)" hint="Ebből számolom, mikor lesz meg terv szerint.">
        <MoneyInput name="monthly_plan" />
      </Label>
      <Label text="Határidő (nem kötelező)">
        <TextInput name="deadline" type="date" />
      </Label>
      <Submit>Cél felvétele</Submit>
    </ActionForm>
  );
}

export function GoalEditForm({
  goal,
}: {
  goal: { id: string; kind: string; name: string; target: number | null; deadline: string | null; monthlyPlan: number | null };
}) {
  return (
    <ActionForm action={updateGoal} className="flex flex-col gap-4">
      <input type="hidden" name="id" value={goal.id} />
      <input type="hidden" name="kind" value={goal.kind} />
      <Label text="Név">
        <TextInput name="name" required defaultValue={goal.name} />
      </Label>
      {goal.kind !== "house" && (
        <Label text="Célösszeg">
          <MoneyInput name="target" defaultValue={goal.target} required />
        </Label>
      )}
      <Label text="Havi terv">
        <MoneyInput name="monthly_plan" defaultValue={goal.monthlyPlan} />
      </Label>
      <Label text="Határidő">
        <TextInput name="deadline" type="date" defaultValue={goal.deadline} />
      </Label>
      <Submit variant="ghost">Mentés</Submit>
    </ActionForm>
  );
}

export function ArchiveGoalForm({ id, balance }: { id: string; balance: number }) {
  return (
    <ActionForm action={archiveGoal}>
      <input type="hidden" name="id" value={id} />
      <ConfirmSubmit
        text={
          balance > 0
            ? `Biztosan törlöd a célt? A rajta lévő ${formatFt(balance)} nem vész el, az általános megtakarításhoz kerül.`
            : "Biztosan törlöd a célt?"
        }
      >
        Cél törlése
      </ConfirmSubmit>
    </ActionForm>
  );
}

export function AssetEditForm({ asset }: { asset: { id: string; name: string; maturity: string | null; note: string | null } }) {
  return (
    <ActionForm action={updateAsset} className="flex flex-col gap-4">
      <input type="hidden" name="id" value={asset.id} />
      <Label text="Megnevezés">
        <TextInput name="name" required defaultValue={asset.name} />
      </Label>
      <Label text="Lejárat">
        <TextInput name="maturity" type="date" defaultValue={asset.maturity} />
      </Label>
      <Label text="Megjegyzés">
        <TextInput name="note" defaultValue={asset.note} placeholder="pl. kamat, feltételek" />
      </Label>
      <Submit variant="ghost">Mentés</Submit>
    </ActionForm>
  );
}

export function ArchiveAssetForm({ id }: { id: string }) {
  return (
    <ActionForm action={archiveAsset}>
      <input type="hidden" name="id" value={id} />
      <ConfirmSubmit text="Biztosan törlöd ezt az eszközt?">Eszköz törlése</ConfirmSubmit>
    </ActionForm>
  );
}

export function WithdrawForm({
  assetId,
  balance,
  accounts,
  goals,
  today,
  defaultGoal,
}: {
  assetId: string;
  balance: number;
  accounts: Opt[];
  goals: Opt[];
  today: string;
  defaultGoal?: string;
}) {
  return (
    <ActionForm action={withdraw} className="flex flex-col gap-4">
      <input type="hidden" name="asset_id" value={assetId} />
      <Label text="Mennyit kaptál kézhez?" hint="Lejáratkor a kamattal együtt. A különbözet hozamként látszik.">
        <MoneyInput name="received" required />
      </Label>
      <Label text="Mennyivel csökken az eszköz egyenlege?" hint={`Most ${formatFt(balance)} van rajta. Ha a teljes összeget kiveszed, ezt írd ide.`}>
        <MoneyInput name="principal" defaultValue={balance} />
      </Label>
      <Label text="Hová került a pénz?">
        <Select name="account_id" options={accounts} />
      </Label>
      {goals.length > 0 && (
        <Label text="Melyik cél pénze volt?" hint="Abból a célból vonódik le, amelyiket választod.">
          <Select name="goal_id" options={[{ value: "", label: "Általános (nincs célja)" }, ...goals]} defaultValue={defaultGoal} />
        </Label>
      )}
      <Label text="Dátum">
        <TextInput name="date" type="date" defaultValue={today} max={today} />
      </Label>
      <Submit>Kivétel rögzítése</Submit>
    </ActionForm>
  );
}

export function ReallocateForm({
  options,
  defaultFrom,
  defaultTo,
  back,
}: {
  options: (Opt & { balance: number })[];
  defaultFrom?: string;
  defaultTo?: string;
  back?: string;
}) {
  const withBalance = options.map((o) => ({ value: o.value, label: `${o.label} · ${formatFt(o.balance)}` }));
  return (
    <ActionForm action={reallocate} className={card}>
      {back && <input type="hidden" name="back" value={back} />}
      <Label text="Honnan">
        <Select name="from" options={withBalance} defaultValue={defaultFrom} />
      </Label>
      <Label text="Hová">
        <Select name="to" options={options.map(({ value, label }) => ({ value, label }))} defaultValue={defaultTo} />
      </Label>
      <Label text="Összeg" hint="A pénz ugyanott marad (pl. az állampapíron), csak a „címkéje” változik.">
        <MoneyInput name="amount" required />
      </Label>
      <Submit>Átcsoportosítás</Submit>
    </ActionForm>
  );
}

function ConfirmSubmit({ text, children }: { text: string; children: React.ReactNode }) {
  return (
    <div
      onClickCapture={(e) => {
        if ((e.target as HTMLElement).closest("button") && !window.confirm(text)) {
          e.preventDefault();
          e.stopPropagation();
        }
      }}
    >
      <Submit variant="danger">{children}</Submit>
    </div>
  );
}
