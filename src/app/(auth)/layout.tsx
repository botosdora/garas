import { Logo } from "@/components/Logo";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-4 px-4 pt-6 pb-10">
      <section className="flex flex-col gap-3 rounded-[28px] border border-hero-border bg-hero p-6 text-hero-ink">
        <Logo className="text-[28px]" onDark />
        <p className="text-sm font-semibold text-hero-muted">
          Kiadások, keretek, megtakarítások és célok egy helyen.
        </p>
      </section>
      <main className="flex flex-col gap-4 rounded-[28px] border border-card-border bg-card p-5">{children}</main>
    </div>
  );
}
