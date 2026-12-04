import type { Metadata } from "next";
import { ComingSoon } from "@/components/ComingSoon";

export const metadata: Metadata = { title: "Kiadások · Garas" };

export default function Page() {
  return <ComingSoon title="Kiadások" text="Itt lesznek a tételek szűrőkkel, a kimutatás kategóriánként és a keretek." />;
}
