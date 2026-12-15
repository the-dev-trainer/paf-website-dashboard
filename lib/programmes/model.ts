/**
 * Online programmes: rules shared by the website, the member space and the
 * dashboard (no server code here).
 *
 * A programme lasts PROGRAMME_MONTHS months. Each confirmed payment gives
 * ACCESS_DAYS days of access and unlocks the next month of videos. Renewing
 * early adds the 30 days after the current access ends, so no day is lost.
 */
import type { PaymentMethod } from "@/lib/insights/types";

export const PROGRAMME_MONTHS = 6;
export const ACCESS_DAYS = 30;
/** The member can pay the next month this many days before their access ends. */
export const RENEW_WINDOW_DAYS = 7;

const DAY = 24 * 60 * 60 * 1000;

export type ProgrammePaymentStatus = "submitted" | "paid" | "rejected";

export type ProgrammeMember = {
  id: string;
  userId: string | null;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  createdAt: string;
};

export type ProgrammeEnrollment = {
  id: string;
  memberId: string;
  programmeSlug: string;
  createdAt: string;
};

export type ProgrammePayment = {
  id: string;
  enrollmentId: string;
  month: number;
  amount: number;
  method: PaymentMethod;
  reference: string;
  status: ProgrammePaymentStatus;
  submittedAt: string;
  decidedAt: string | null;
  decidedBy: string | null;
  accessFrom: string | null;
  accessUntil: string | null;
};

export type ProgrammeVideo = {
  id: string;
  programmeSlug: string;
  month: number;
  title: string;
  description: string;
  storagePath: string;
  sizeBytes: number | null;
  position: number;
  createdAt: string;
  createdBy: string | null;
};

export type AccessState = {
  /** Months confirmed so far (0 to 6): months 1..unlockedMonths are unlocked. */
  unlockedMonths: number;
  /** End of the paid access (latest confirmed payment), or null before the first one. */
  accessUntil: string | null;
  active: boolean;
  daysLeft: number;
  /** Payment waiting for an admin, if any. */
  pending: ProgrammePayment | null;
  /** Latest refused payment, when it was not followed by a new one. */
  rejected: ProgrammePayment | null;
  /** The month the next payment is for, or null when all 6 are paid. */
  nextMonth: number | null;
  /** Whether the member may pay now (no pending payment, first month, expired or ending soon). */
  canPay: boolean;
  completed: boolean;
};

export function accessState(payments: ProgrammePayment[], now = new Date()): AccessState {
  const paid = payments.filter((p) => p.status === "paid");
  const unlockedMonths = paid.reduce((m, p) => Math.max(m, p.month), 0);
  const accessUntil = paid.reduce<string | null>(
    (latest, p) => (p.accessUntil && (!latest || p.accessUntil > latest) ? p.accessUntil : latest),
    null,
  );
  const msLeft = accessUntil ? new Date(accessUntil).getTime() - now.getTime() : 0;
  const active = msLeft > 0;
  const daysLeft = active ? Math.ceil(msLeft / DAY) : 0;
  const pending = payments.find((p) => p.status === "submitted") ?? null;
  const nextMonth = unlockedMonths < PROGRAMME_MONTHS ? unlockedMonths + 1 : null;
  const rejected =
    pending || !nextMonth
      ? null
      : (payments
          .filter((p) => p.status === "rejected" && p.month === nextMonth)
          .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt))[0] ?? null);
  const canPay = !pending && nextMonth !== null && (!active || daysLeft <= RENEW_WINDOW_DAYS);
  return {
    unlockedMonths,
    accessUntil,
    active,
    daysLeft,
    pending,
    rejected,
    nextMonth,
    canPay,
    completed: nextMonth === null && !active,
  };
}

/** Access window given by a payment confirmed at `now`: starts when the current access ends, if later. */
export function accessWindow(currentUntil: string | null, now = new Date()) {
  const from = currentUntil && new Date(currentUntil) > now ? new Date(currentUntil) : now;
  return { from: from.toISOString(), until: new Date(from.getTime() + ACCESS_DAYS * DAY).toISOString() };
}

/** First day the member may pay the next month. */
export const renewFrom = (accessUntil: string) => new Date(new Date(accessUntil).getTime() - RENEW_WINDOW_DAYS * DAY).toISOString();

export const REFERENCE = /^[A-Za-z0-9 ._:/-]{4,60}$/;

/** "15 janvier 2027" (Dakar time = UTC). */
export const formatLongDate = (iso: string) =>
  new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(iso));

export const formatBytes = (n: number | null) =>
  n == null ? "" : n >= 1e9 ? `${(n / 1e9).toFixed(1).replace(".", ",")} Go` : `${Math.max(1, Math.round(n / 1e6))} Mo`;
