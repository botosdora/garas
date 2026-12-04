import Link from "next/link";
import { Search } from "lucide-react";

// A Tételek oldal fülei: Kiadás / Bevétel / Keretek, mellettük a keresés.
export function TypeTabs({ current, ho }: { current: "expense" | "income" | "budgets"; ho?: string }) {
  const tabs = [
    { key: "expense", label: "Kiadás", href: `/kiadasok${ho ? `?ho=${ho}` : ""}` },
    { key: "income", label: "Bevétel", href: `/kiadasok?tipus=bevetel${ho ? `&ho=${ho}` : ""}` },
    { key: "budgets", label: "Keretek", href: "/kiadasok?tipus=keretek" },
  ];
  return (
    <div className="flex items-center gap-2 px-4 pb-3.5">
      <nav aria-label="Nézet" className="grid flex-1 grid-cols-3 gap-0.5 rounded-full bg-card p-[3px]">
        {tabs.map((t) => (
          <Link
            key={t.key}
            href={t.href}
            replace
            scroll={false}
            aria-current={current === t.key ? "page" : undefined}
            className={`flex h-9 items-center justify-center rounded-full text-[13px] font-extrabold ${
              current === t.key ? "bg-ink text-bg" : "text-muted"
            }`}
          >
            {t.label}
          </Link>
        ))}
      </nav>
      <Link
        href="/kiadasok/kereses"
        aria-label="Keresés a tételek között"
        className="flex size-[42px] flex-none items-center justify-center rounded-full bg-card"
      >
        <Search aria-hidden size={19} strokeWidth={2.4} />
      </Link>
    </div>
  );
}
