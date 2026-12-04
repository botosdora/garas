"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signUp, type FormState } from "../actions";
import { Field, FormMessage, SubmitButton } from "@/components/ui";

export function SignUpForm({ code }: { code?: string }) {
  const [state, action] = useActionState<FormState, FormData>(signUp, {});
  if (state.success) {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="font-display text-xl font-semibold">Már majdnem kész</h1>
        <FormMessage success={state.success} />
        <Link href="/belepes" className="text-sm font-bold text-muted">
          Vissza a belépéshez
        </Link>
      </div>
    );
  }
  return (
    <form action={action} className="flex flex-col gap-4">
      <h1 className="font-display text-xl font-semibold">Regisztráció</h1>
      <Field
        label="Meghívókód"
        name="invite_code"
        autoComplete="off"
        defaultValue={code}
        placeholder="pl. K7MQ2XRA"
        hint="A Garas csak meghívóval használható."
      />
      <Field label="Neved" name="full_name" autoComplete="name" />
      <Field label="E-mail cím" name="email" type="email" autoComplete="email" />
      <Field
        label="Jelszó"
        name="password"
        type="password"
        autoComplete="new-password"
        hint="Legalább 8 karakter."
      />
      <FormMessage error={state.error} />
      <SubmitButton pendingText="Regisztráció…">Regisztráció</SubmitButton>
      <Link href="/belepes" className="text-sm font-bold text-muted">
        Van már fiókod? Belépés
      </Link>
    </form>
  );
}
