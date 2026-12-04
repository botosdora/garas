// Töltés közbeni „helykitöltő” vázak: azonnal megjelennek oldalváltáskor,
// amíg a valódi adatok megérkeznek.

function Bone({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded-full bg-line ${className}`} />;
}

function HeaderSkeleton() {
  return (
    <header className="flex items-center justify-between px-5 pt-5 pb-2">
      <div className="flex flex-col gap-2">
        <Bone className="h-3 w-32" />
        <Bone className="h-6 w-24" />
      </div>
      <div className="size-11 rounded-full bg-hero" />
    </header>
  );
}

function CardSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <section className="flex flex-col gap-3.5 rounded-[28px] border border-card-border bg-card p-[18px]">
      <Bone className="h-4 w-28" />
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center justify-between gap-3">
          <Bone className="h-3.5 w-36" />
          <Bone className="h-3.5 w-16" />
        </div>
      ))}
    </section>
  );
}

/** Általános oldalváz: fejléc, fekete kártya, két fehér kártya. */
export function PageSkeleton() {
  return (
    <div role="status" aria-label="Betöltés…">
      <HeaderSkeleton />
      <main className="flex flex-col gap-3.5 px-4 pt-2 pb-[110px]">
        <section className="flex h-[260px] flex-col gap-4 rounded-[28px] border border-hero-border bg-hero p-5">
          <div className="h-3.5 w-40 animate-pulse rounded-full bg-hero-track" />
          <div className="h-9 w-48 animate-pulse rounded-full bg-hero-track" />
          <div className="mt-2 size-[116px] animate-pulse rounded-full border-[10px] border-hero-track" />
        </section>
        <CardSkeleton rows={2} />
        <CardSkeleton rows={3} />
      </main>
    </div>
  );
}

/** A gyors rögzítés váza: fekete összegkártya, kategóriák, számbillentyűk. */
export function EntrySkeleton() {
  return (
    <div role="status" aria-label="Betöltés…" className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col gap-3 px-3 pt-3 pb-4">
      <section className="flex h-[170px] flex-col items-center justify-end gap-3 rounded-[28px] border border-hero-border bg-hero p-5">
        <div className="h-11 w-40 animate-pulse rounded-full bg-hero-track" />
        <div className="h-3 w-48 animate-pulse rounded-full bg-hero-track" />
      </section>
      <section className="grid grid-cols-5 gap-x-1 gap-y-3">
        {Array.from({ length: 10 }, (_, i) => (
          <div key={i} className="flex flex-col items-center gap-1.5">
            <div className="size-[52px] animate-pulse rounded-[18px] bg-card" />
            <Bone className="h-2.5 w-10" />
          </div>
        ))}
      </section>
      <div className="flex-1" />
      <div className="h-[58px] rounded-[20px] bg-line" />
    </div>
  );
}
