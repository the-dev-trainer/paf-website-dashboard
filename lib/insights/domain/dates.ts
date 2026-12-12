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
