// Pénz és dátum megjelenítése magyarul.

/** 245700 → "245 700" (nem törhető szóközzel) */
export function formatNumber(n: number): string {
  return Math.round(n)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}

/** 245700 → "245 700 Ft" */
export function formatFt(n: number): string {
  return `${formatNumber(n)} Ft`;
}

/** Előjeles összeg: "+300 000 Ft" / "−12 000 Ft" */
export function formatSignedFt(n: number): string {
  if (n === 0) return formatFt(0);
  return `${n > 0 ? "+" : "−"}${formatFt(Math.abs(n))}`;
}

export const MONTHS = [
  "január", "február", "március", "április", "május", "június",
  "július", "augusztus", "szeptember", "október", "november", "december",
];

export const MONTHS_SHORT = [
  "jan.", "febr.", "márc.", "ápr.", "máj.", "jún.",
  "júl.", "aug.", "szept.", "okt.", "nov.", "dec.",
];

/** A hónap neve ragozva: "decemberben", "januárban" */
export function monthInessive(monthIndex: number): string {
  const name = MONTHS[monthIndex];
  const back = /[aáoóuú][^aáeéiíoóöőuúüű]*$/.test(name);
  return `${name}${back ? "ban" : "ben"}`;
}

export function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** "2026-12-04" → "dec. 4." */
export function formatShortDate(iso: string): string {
  const [, m, d] = iso.split("-").map(Number);
  return `${MONTHS_SHORT[m - 1]} ${d}.`;
}

/** A hónap neve -hoz/-hez raggal: "novemberhez", "januárhoz" */
export function monthAllative(monthIndex: number): string {
  const name = MONTHS[monthIndex];
  const back = /[aáoóuú][^aáeéiíoóöőuúüű]*$/.test(name);
  return `${name}${back ? "hoz" : "hez"}`;
}

/** Névelő: "az" magánhangzó előtt, különben "a" ("az Étel", "a Lakás") */
export function article(word: string): string {
  return /^[aáeéiíoóöőuúüű]/i.test(word) ? "az" : "a";
}
