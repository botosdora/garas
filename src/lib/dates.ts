// Dátumok „YYYY-MM-DD” szövegként; a mai napot magyar idő szerint vesszük.

export function todayIso(): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Budapest" }).format(new Date());
}

export function parseIso(iso: string): { y: number; m: number; d: number } {
  const [y, m, d] = iso.split("-").map(Number);
  return { y, m, d };
}

export function toIso(y: number, m: number, d: number): string {
  // m: 1–12; a túlcsorduló hónapot/napot a Date rendbe teszi
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toISOString().slice(0, 10);
}

export function addDays(iso: string, days: number): string {
  const { y, m, d } = parseIso(iso);
  return toIso(y, m, d + days);
}

export function daysBetween(fromIso: string, toIsoDate: string): number {
  const a = Date.parse(`${fromIso}T00:00:00Z`);
  const b = Date.parse(`${toIsoDate}T00:00:00Z`);
  return Math.round((b - a) / 86_400_000);
}

/**
 * A pénzügyi hónap, amelybe a nap esik (ugyanaz, mint az adatbázis period_start()-ja).
 * startDay: a kassza kezdőnapja (1–28).
 */
export function periodFor(iso: string, startDay: number) {
  const { y, m, d } = parseIso(iso);
  const start = d >= startDay ? toIso(y, m, startDay) : toIso(y, m - 1, startDay);
  const s = parseIso(start);
  const end = toIso(s.y, s.m + 1, startDay - 1);
  const length = daysBetween(start, end) + 1;
  const dayNo = daysBetween(start, iso) + 1;
  // Melyik naptári hónap „nevét” viseli: amelyikben a nagyobb része van.
  const labelMonth = startDay <= 15 ? s.m - 1 : s.m % 12;
  return { start, end, length, dayNo, labelMonth };
}

/** Az előző pénzügyi hónap kezdete */
export function previousPeriodStart(startIso: string, startDay: number): string {
  const { y, m } = parseIso(startIso);
  return toIso(y, m - 1, startDay);
}
