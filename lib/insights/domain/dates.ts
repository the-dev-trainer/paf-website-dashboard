/** Date helpers. Calendar dates are `YYYY-MM-DD` in the server's local time zone. */

const pad = (n: number) => String(n).padStart(2, "0");

export function toISODate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export const todayISO = () => toISODate(new Date());

export function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  return toISODate(new Date(y, m - 1, d + days));
}

/** Same day `months` later, or the last day of that month if it is shorter. */
export function addMonths(iso: string, months: number): string {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  const last = new Date(y, m + months, 0).getDate();
  return toISODate(new Date(y, m - 1 + months, Math.min(d, last)));
}

/** Full months between two calendar dates, never negative. */
export function monthsBetween(from: string, to: string): number {
  const [y1, m1] = from.split("-").map(Number);
  const [y2, m2] = to.split("-").map(Number);
  const months = (y2 - y1) * 12 + (m2 - m1);
  return Math.max(0, addMonths(from, months) > to ? months - 1 : months);
}

export const isISODate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(new Date(v).getTime());

const parse = (iso: string) => {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d);
};

export const formatDate = (iso: string) =>
  new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric" }).format(parse(iso));

export const formatDateLong = (d: Date) =>
  new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(d);

export const formatDayMonth = (iso: string) =>
  new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" }).format(parse(iso));

export const formatWeekday = (iso: string) =>
  new Intl.DateTimeFormat("fr-FR", { weekday: "short" }).format(parse(iso));

export const formatTime = (isoTimestamp: string) =>
  new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit" }).format(new Date(isoTimestamp));

/** "à l’instant", "il y a 5 min", "hier", "12 janv." */
export function formatRelative(isoTimestamp: string, now = new Date()): string {
  const diff = (now.getTime() - new Date(isoTimestamp).getTime()) / 1000;
  if (diff < 60) return "à l’instant";
  if (diff < 3600) return `il y a ${Math.floor(diff / 60)} min`;
  const today = toISODate(now);
  const day = toISODate(new Date(isoTimestamp));
  if (day === today) return `il y a ${Math.floor(diff / 3600)} h`;
  if (day === addDays(today, -1)) return `hier, ${formatTime(isoTimestamp)}`;
  return formatDayMonth(day);
}
