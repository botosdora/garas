"use client";

import { useEffect, useState } from "react";
import { CircleCheck } from "lucide-react";

// Rövid felugró üzenet (pl. „Bevétel mentve”). A gyökér layoutban van, így
// oldalváltás után is látszik. Bárhonnan hívható: showToast("…").
const EVENT = "garas-toast";

export function showToast(text: string) {
  window.dispatchEvent(new CustomEvent(EVENT, { detail: text }));
}

export function Toast() {
  const [text, setText] = useState<string | null>(null);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const onToast = (e: Event) => {
      setText((e as CustomEvent<string>).detail);
      clearTimeout(timer);
      timer = setTimeout(() => setText(null), 2600);
    };
    window.addEventListener(EVENT, onToast);
    return () => {
      window.removeEventListener(EVENT, onToast);
      clearTimeout(timer);
    };
  }, []);

  return (
    <div
      role="status"
      aria-live="polite"
      className={`pointer-events-none fixed inset-x-0 top-[max(16px,env(safe-area-inset-top))] z-30 flex justify-center px-4 transition-all duration-300 ${
        text ? "translate-y-0 opacity-100" : "-translate-y-4 opacity-0"
      }`}
    >
      {text && (
        <span className="flex items-center gap-2 rounded-full bg-neon px-4 py-2.5 text-sm font-extrabold text-neon-ink shadow-lg">
          <CircleCheck aria-hidden size={18} strokeWidth={2.4} />
          {text}
        </span>
      )}
    </div>
  );
}
