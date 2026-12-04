"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signIn, type FormState } from "../actions";
import { Field, FormMessage, SubmitButton } from "@/components/ui";

export function SignInForm() {
  const [state, action] = useActionState<FormState, FormData>(signIn, {});
  return (
    <form action={action} className="flex flex-col gap-4">
      <h1 className="font-display text-xl font-semibold">Belépés</h1>
      <Field label="E-mail cím" name="email" type="email" autoComplete="email" />
      <Field label="Jelszó" name="password" type="password" autoComplete="current-password" />
      <FormMessage error={state.error} />
      <SubmitButton pendingText="Belépés…">Belépés</SubmitButton>
      <div className="flex justify-between text-sm font-bold text-muted">
        <Link href="/elfelejtett-jelszo">Elfelejtett jelszó</Link>
        <Link href="/regisztracio">Regisztráció</Link>
      </div>
    </form>
  );
}
