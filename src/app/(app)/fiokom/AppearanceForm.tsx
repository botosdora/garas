"use client";

import { useState, useTransition } from "react";
import { updateAppearance } from "./actions";

const THEMES = [
  { value: "light", label: "Világos" },
  { value: "dark", label: "Sötét" },
  { value: "system", label: "Rendszer" },
];
const ACCENTS = ["#7B61FF", "#3D7BFF", "#FF5C8A", "#19B394", "#F28C28"];

export function AppearanceForm(props: { theme: string; accentLight: string; accentDark: string }) {
  const [theme, setTheme] = useState(props.theme);
  const [accentLight, setAccentLight] = useState(props.accentLight.toUpperCase());
  const [accentDark, setAccentDark] = useState(props.accentDark.toUpperCase());
  const [, startTransition] = useTransition();

  // Minden választás azonnal mentődik, és rögtön látszik is.
  function save(next: { theme?: string; accentLight?: string; accentDark?: string }) {
    const t = next.theme ?? theme;
    const l = next.accentLight ?? accentLight;
    const d = next.accentDark ?? accentDark;
    const root = document.documentElement;
    root.setAttribute("data-theme", t);
    root.style.setProperty("--accent-light", l);
    root.style.setProperty("--accent-dark", d);
    const form = new FormData();
    form.set("theme", t);
    form.set("accent_light", l);
    form.set("accent_dark", d);
    startTransition(() => updateAppearance(form));
  }

  return (
    <div className="flex flex-col gap-4">
      <div role="radiogroup" aria-label="Téma" className="flex gap-0.5 rounded-full bg-soft p-[3px]">
        {THEMES.map((t) => (
          <button
            key={t.value}
            type="button"
            role="radio"
            aria-checked={theme === t.value}
            onClick={() => {
              setTheme(t.value);
              save({ theme: t.value });
            }}
            className={`h-9 flex-1 rounded-full text-[13px] font-extrabold ${
              theme === t.value ? "bg-hero text-hero-ink" : "text-muted"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      <Swatches
        label="Kiemelő szín világosban"
        value={accentLight}
        onPick={(c) => {
          setAccentLight(c);
          save({ accentLight: c });
        }}
      />
      <Swatches
        label="Kiemelő szín sötétben"
        value={accentDark}
        onPick={(c) => {
          setAccentDark(c);
          save({ accentDark: c });
        }}
      />
    </div>
  );
}

function Swatches({ label, value, onPick }: { label: string; value: string; onPick: (c: string) => void }) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-[13px] font-bold">{label}</span>
      <div role="radiogroup" aria-label={label} className="flex gap-2.5">
        {ACCENTS.map((c) => (
          <button
            key={c}
            type="button"
            role="radio"
            aria-checked={value === c}
            aria-label={c}
            onClick={() => onPick(c)}
            className={`size-11 rounded-full ${value === c ? "ring-[3px] ring-ink ring-offset-2 ring-offset-card" : ""}`}
            style={{ background: c }}
          />
        ))}
      </div>
    </div>
  );
}
