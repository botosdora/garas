"use client";

import { useActionState } from "react";
import { setNewPassword, type FormState } from "../../actions";
import { Field, FormMessage, SubmitButton } from "@/components/ui";

export default function NewPasswordPage() {
  const [state, action] = useActionState<FormState, FormData>(setNewPassword, {});
  return (
    <form action={action} className="flex flex-col gap-4">
      <h1 className="font-display text-xl font-semibold">Új jelszó</h1>
      <Field
        label="Új jelszó"
        name="password"
        type="password"
        autoComplete="new-password"
        hint="Legalább 8 karakter."
      />
      <FormMessage error={state.error} />
      <SubmitButton pendingText="Mentés…">Jelszó mentése</SubmitButton>
    </form>
  );
}
