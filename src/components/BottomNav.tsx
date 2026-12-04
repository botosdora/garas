"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChartLine, CreditCard, House, Plus, WalletMinimal } from "lucide-react";

const ITEMS = [
  { href: "/", label: "Főoldal", Icon: House },
  { href: "/kiadasok", label: "Kiadások", Icon: CreditCard },
  null, // középen a „+” gomb
  { href: "/megtakaritasok", label: "Megtakarítás", Icon: WalletMinimal },
  { href: "/vagyon", label: "Vagyon", Icon: ChartLine },
];

export function BottomNav() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Fő menü"
      className="fixed inset-x-3 bottom-[max(16px,env(safe-area-inset-bottom))] z-20 mx-auto grid h-[68px] max-w-[456px] grid-cols-5 items-center rounded-[26px] border border-hero-border bg-hero"
    >
      {ITEMS.map((item) => {
        if (!item)
          return (
            <Link key="uj" href="/rogzites" aria-label="Új tétel" className="flex justify-center">
              <span className="flex size-[52px] items-center justify-center rounded-[18px] bg-neon text-neon-ink">
                <Plus aria-hidden size={26} strokeWidth={2.5} />
              </span>
            </Link>
          );
        const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`flex flex-col items-center gap-0.5 text-[10px] ${
              active ? "font-extrabold text-neon" : "font-bold text-hero-muted"
            }`}
          >
            <item.Icon aria-hidden size={22} strokeWidth={2} />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
