import Link from "next/link";
import { Logo } from "@/components/Logo";
import { getProfile } from "@/lib/session";

// A képernyők teteje: kis felirat, cím (vagy logó), jobbra a Fiókom gomb.
export async function PageHeader({ eyebrow, title }: { eyebrow?: string; title?: string }) {
  const profile = await getProfile();
  const initial = (profile?.full_name || profile?.email || "?").trim().charAt(0).toUpperCase();
  return (
    <header className="flex items-center justify-between px-5 pt-5 pb-2">
      <div className="flex flex-col gap-0.5">
        {eyebrow && <span className="text-[13px] font-semibold text-muted">{eyebrow}</span>}
        {title ? (
          <h1 className="font-display text-2xl font-bold tracking-[-0.02em]">{title}</h1>
        ) : (
          <Logo />
        )}
      </div>
      <Link
        href="/fiokom"
        aria-label="Fiókom"
        className="flex size-11 items-center justify-center rounded-full border border-hero-border bg-hero text-base font-extrabold text-neon"
      >
        {initial}
      </Link>
    </header>
  );
}
