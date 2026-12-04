"use client";

import { useFormStatus } from "react-dom";

// Közös űrlapelemek a Lendület stílusban.

export function Field({
  label,
  name,
  type = "text",
  autoComplete,
  required = true,
  defaultValue,
  placeholder,
  hint,
  inputMode,
}: {
  label: string;
  name: string;
  type?: string;
  autoComplete?: string;
  required?: boolean;
  defaultValue?: string;
  placeholder?: string;
  hint?: string;
  inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"];
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[13px] font-bold">{label}</span>
      <input
        name={name}
        type={type}
        autoComplete={autoComplete}
        required={required}
        defaultValue={defaultValue}
        placeholder={placeholder}
        inputMode={inputMode}
        className="h-12 rounded-2xl border-[1.5px] border-line bg-card px-4 text-[15px] font-semibold text-ink outline-none placeholder:font-medium placeholder:text-faint focus:border-accent"
      />
      {hint && <span className="text-xs text-muted">{hint}</span>}
    </label>
  );
}

export function SubmitButton({ children, pendingText }: { children: React.ReactNode; pendingText?: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="h-14 rounded-[20px] bg-neon text-base font-extrabold text-neon-ink transition-opacity disabled:opacity-60"
    >
      {pending ? (pendingText ?? "Egy pillanat…") : children}
    </button>
  );
}

export function FormMessage({ error, success }: { error?: string; success?: string }) {
  if (error)
    return (
      <p role="alert" className="rounded-2xl bg-danger/10 px-4 py-3 text-sm font-semibold text-danger">
        {error}
      </p>
    );
  if (success)
    return (
      <p role="status" className="rounded-2xl bg-accent-soft px-4 py-3 text-sm font-semibold">
        {success}
      </p>
    );
  return null;
}
