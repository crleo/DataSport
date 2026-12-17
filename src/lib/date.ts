/**
 * Pure ISO calendar date utilities (YYYY-MM-DD) without local timezone drift.
 */

export function formatIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function todayIso(): string {
  return formatIsoDate(new Date());
}

export function isValidIsoDate(value: string | null | undefined): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

export function parseIsoDateUtc(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function addDays(iso: string, days: number): string {
  const dt = parseIsoDateUtc(iso);
  dt.setUTCDate(dt.getUTCDate() + days);
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const d = String(dt.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function diffDays(fromIso: string, toIso: string): number {
  const a = parseIsoDateUtc(fromIso).getTime();
  const b = parseIsoDateUtc(toIso).getTime();
  return Math.round((b - a) / 86_400_000);
}

/** Returns the Monday (YYYY-MM-DD) of the ISO week containing `iso`. */
export function startOfIsoWeek(iso: string): string {
  const dt = parseIsoDateUtc(iso);
  const day = dt.getUTCDay(); // 0=Sun, 1=Mon, ...
  const offset = day === 0 ? -6 : 1 - day;
  return addDays(iso, offset);
}

/** Returns the 7 ISO dates Mon..Sun for the week containing `iso`. */
export function getWeekDates(iso: string): string[] {
  const monday = startOfIsoWeek(iso);
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

/** Exact completed years between birthDate and targetDate (Excel DATEDIF "Y"). */
export function completedYears(birthIso: string, onIso: string): number {
  const [by, bm, bd] = birthIso.split("-").map(Number);
  const [oy, om, od] = onIso.split("-").map(Number);
  let age = oy - by;
  if (om < bm || (om === bm && od < bd)) {
    age -= 1;
  }
  return Math.max(0, age);
}

const FR_WEEKDAYS_SHORT = ["Dim", "Lun", "Mar", "Mer", "Jeu", "Ven", "Sam"];
const FR_MONTHS_SHORT = [
  "janv.",
  "févr.",
  "mars",
  "avr.",
  "mai",
  "juin",
  "juil.",
  "août",
  "sept.",
  "oct.",
  "nov.",
  "déc.",
];

export function formatFrShortDay(iso: string): { weekday: string; dayNum: number; month: string } {
  const dt = parseIsoDateUtc(iso);
  return {
    weekday: FR_WEEKDAYS_SHORT[dt.getUTCDay()],
    dayNum: dt.getUTCDate(),
    month: FR_MONTHS_SHORT[dt.getUTCMonth()],
  };
}

export function formatFrDateLabel(iso: string): string {
  const { weekday, dayNum, month } = formatFrShortDay(iso);
  return `${weekday} ${dayNum} ${month}`;
}

export function listDateRange(fromIso: string, toIso: string): string[] {
  const days = diffDays(fromIso, toIso);
  if (days < 0) return [];
  return Array.from({ length: days + 1 }, (_, i) => addDays(fromIso, i));
}
