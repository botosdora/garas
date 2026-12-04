"use client";

import Link from "next/link";
import { useActionState } from "react";
import { requestPasswordReset, type FormState } from "../actions";
import { Field, FormMessage, SubmitButton } from "@/components/ui";

export default function ForgotPasswordPage() {
  const [state, action] = useActionState<FormState, FormData>(requestPasswordReset, {});
  return (
    <form action={action} className="flex flex-col gap-4">
      <h1 className="font-display text-xl font-semibold">Elfelejtett jelszó</h1>
      <p className="text-sm text-muted">Küldünk egy linket, amivel új jelszót adhatsz meg.</p>
      <Field label="E-mail cím" name="email" type="email" autoComplete="email" />
      <FormMessage error={state.error} success={state.success} />
      <SubmitButton pendingText="Küldés…">Link küldése</SubmitButton>
      <Link href="/belepes" className="text-sm font-bold text-muted">
        Vissza a belépéshez
      </Link>
    </form>
  );
}
