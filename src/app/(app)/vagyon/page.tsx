import type { Metadata } from "next";
import { ComingSoon } from "@/components/ComingSoon";

export const metadata: Metadata = { title: "Vagyon · Garas" };

export default function Page() {
  return <ComingSoon title="Vagyon" text="Itt lesz a teljes vagyon, a megoszlása és az alakulása hónapról hónapra." />;
}
