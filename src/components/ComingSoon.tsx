import { PageHeader } from "@/components/PageHeader";

export function ComingSoon({ title, text }: { title: string; text: string }) {
  return (
    <>
      <PageHeader title={title} />
      <main className="px-4 pt-2 pb-[110px]">
        <section className="flex flex-col gap-2 rounded-[28px] border border-card-border bg-card p-5">
          <span className="w-fit rounded-full bg-neon px-2.5 py-1 text-xs font-extrabold text-neon-ink">Hamarosan</span>
          <p className="text-sm text-muted">{text}</p>
        </section>
      </main>
    </>
  );
}
