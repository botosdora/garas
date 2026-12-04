import { ViewTransition } from "react";
import { BottomNav } from "@/components/BottomNav";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto min-h-dvh w-full max-w-[480px]">
      {/* képernyőváltáskor finom átúszás (ahol a böngésző tudja) */}
      <ViewTransition>{children}</ViewTransition>
      <BottomNav />
    </div>
  );
}
