import type { Metadata } from "next";
import { LogOut } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { getProfile } from "@/lib/session";
import { signOut } from "@/app/(auth)/actions";
import { AppearanceForm } from "./AppearanceForm";

export const metadata: Metadata = { title: "Fiókom · Garas" };

export default async function AccountPage() {
  const profile = await getProfile();
  return (
    <>
      <PageHeader title="Fiókom" />
      <main className="flex flex-col gap-3.5 px-4 pt-2 pb-[110px]">
        <section className="flex flex-col gap-1 rounded-[28px] border border-card-border bg-card p-5">
          <span className="text-[17px] font-extrabold">{profile?.full_name || "Névtelen"}</span>
          <span className="text-sm text-muted">{profile?.email}</span>
        </section>

        <section className="flex flex-col gap-3 rounded-[28px] border border-card-border bg-card p-5">
          <h2 className="text-[17px] font-extrabold">Megjelenés</h2>
          <AppearanceForm
            theme={profile?.theme ?? "system"}
            accentLight={profile?.accent_light ?? "#7B61FF"}
            accentDark={profile?.accent_dark ?? "#3D7BFF"}
          />
        </section>

        <section className="flex flex-col gap-2 rounded-[28px] border border-card-border bg-card p-5">
          <h2 className="text-[17px] font-extrabold">Hamarosan itt</h2>
          <p className="text-sm text-muted">
            Rendszeres bevételek és kiadások, kategóriák, keretek, kezdő egyenlegek, a hónap kezdőnapja és az
            értesítések.
          </p>
        </section>

        <form action={signOut}>
          <button
            type="submit"
            className="flex h-12 w-full items-center justify-center gap-2 rounded-[20px] border-[1.5px] border-line text-sm font-extrabold"
          >
            <LogOut aria-hidden size={18} />
            Kijelentkezés
          </button>
        </form>
      </main>
    </>
  );
}
