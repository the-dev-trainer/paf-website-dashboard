/**
 * Opening hours and availability for online consultation booking.
 * Shared by the booking widget (browser) and the booking action (server),
 * so both always agree on which slots exist.
 *
 * Times are Dakar time (Africa/Dakar, UTC+0 all year, no daylight saving).
 */

/** Consultation hours: first slot starts at OPEN_HOUR (10h), last one ends at CLOSE_HOUR (21h). */
export const OPEN_HOUR = 10;
export const CLOSE_HOUR = 21;
/** Length of one consultation, in minutes. */
export const SLOT_MINUTES = 60;
/** How far ahead a client can book, in days (today included). */
export const BOOKING_WINDOW_DAYS = 30;
/** Minimum notice before a slot, in minutes (no booking for "in 20 minutes"). */
export const MIN_NOTICE_MINUTES = 3 * 60;

type Range = [from: number, to: number]; // hours, `to` excluded

const MONDAY: Range[] = [
  [10, 12], // Aroua
  [16, 18],
];
const TUESDAY: Range[] = [
  [7, 11],
  [16, 19],
];

/**
 * Hours already taken each week, by weekday (0 = Sunday … 6 = Saturday).
 * `null` = closed all day. Every other hour within opening hours is bookable.
 */
export const BLOCKED_HOURS: Record<number, Range[] | null> = {
  0: null, // Sunday: closed
  1: MONDAY,
  2: TUESDAY,
  3: MONDAY, // Wednesday: same as Monday — PENDING CONFIRMATION
  4: TUESDAY, // Thursday: same as Tuesday
  5: MONDAY, // Friday: same as Monday
  6: [
    [7, 12],
    [14, 15],
  ],
};

const pad = (n: number) => String(n).padStart(2, "0");
export const hhmm = (minutes: number) => `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
const toMinutes = (time: string) => {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
};

/** Weekday of a `YYYY-MM-DD` date (0 = Sunday). */
export function weekday(iso: string): number {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function addDaysISO(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + days));
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

/** Current date and time in Dakar. */
export function dakarNow(now = new Date()): { date: string; minutes: number } {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "Africa/Dakar",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(now)
      .map((p) => [p.type, p.value]),
  );
  return { date: `${parts.year}-${parts.month}-${parts.day}`, minutes: Number(parts.hour) * 60 + Number(parts.minute) };
}

/** Every slot of the weekly schedule for a date, ignoring bookings ("07:00", "08:00"…). */
export function scheduledSlots(iso: string): string[] {
  const blocked = BLOCKED_HOURS[weekday(iso)];
  if (blocked === null) return [];
  const slots: string[] = [];
  for (let start = OPEN_HOUR * 60; start + SLOT_MINUTES <= CLOSE_HOUR * 60; start += SLOT_MINUTES) {
    const end = start + SLOT_MINUTES;
    const clash = blocked.some(([from, to]) => start < to * 60 && end > from * 60);
    if (!clash) slots.push(hhmm(start));
  }
  return slots;
}

export type Now = { date: string; minutes: number };

/**
 * Bookable slots for a date: the weekly schedule, minus slots already
 * taken, minus slots that are past or too soon, within the booking window.
 * `taken` holds `"YYYY-MM-DD HH:MM"` keys.
 */
export function openSlots(iso: string, now: Now, taken: ReadonlySet<string>): string[] {
  if (iso < now.date || iso >= addDaysISO(now.date, BOOKING_WINDOW_DAYS)) return [];
  return scheduledSlots(iso).filter((time) => {
    if (taken.has(slotKey(iso, time))) return false;
    if (iso === now.date && toMinutes(time) < now.minutes + MIN_NOTICE_MINUTES) return false;
    return true;
  });
}

export const slotKey = (date: string, time: string) => `${date} ${time}`;
