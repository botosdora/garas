import Link from "next/link";
import { ChevronLeft } from "lucide-react";

// Alképernyők fejléce: vissza gomb, cím, jobbra opcionális gomb.
export function SubPageHeader({ back, title, action }: { back: string; title: string; action?: React.ReactNode }) {
  return (
    <header className="flex items-center gap-2.5 px-4 pt-4 pb-1">
      <Link
        href={back}
        aria-label="Vissza"
        className="flex size-11 shrink-0 items-center justify-center rounded-full border border-card-border bg-card"
      >
        <ChevronLeft aria-hidden size={22} strokeWidth={2.6} />
      </Link>
      <h1 className="min-w-0 flex-1 truncate font-display text-2xl font-bold tracking-[-0.02em]">{title}</h1>
      {action}
    </header>
  );
}
