import type { Metadata } from "next";
import { ComingSoon } from "@/components/ComingSoon";

export const metadata: Metadata = { title: "Megtakarítások · Garas" };

export default function Page() {
  return <ComingSoon title="Megtakarítások" text="Itt lesznek a megtakarítási eszközök, a célok (köztük a ház) és a félretételek naplója." />;
}
