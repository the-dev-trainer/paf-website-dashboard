/**
 * PAF Insights domain entities.
 *
 * These shapes mirror the future Supabase tables (coaches, clients,
 * client_packs, training_sessions, consultations, notifications,
 * activity_log). Dates are ISO strings: `YYYY-MM-DD` for calendar dates,
 * full ISO timestamps for moments in time.
 */

import type { PackPlan } from "@/lib/packs";

export type ID = string;

export type Coach = {
  id: ID;
  /** Supabase Auth user of the coach, linked on first sign in. */
  userId: ID | null;
  name: string;
  /** Short title shown under the name, e.g. "Co-fondateur". */
  title: string;
  email: string | null;
  /** Public path of the profile picture, if any. */
  avatar: string | null;
  /**
   * Admins (Coach Alioune, Docteur Aroua) see everything and manage coaches.
   * Other coaches only see their own clients, never the consultations nor
   * the clients' ratings and feedback (except in the recaps they sign).
   */
  isAdmin: boolean;
  /** The coach can sign in only while this is true. */
  active: boolean;
};

export type ClientStatus = "active" | "inactive";

export type Client = {
  id: ID;
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  coachId: ID;
  status: ClientStatus;
  notes: string;
  /** Supabase Auth account created by a coach for the client space. */
  userId: ID | null;
  /** The client can sign in only while this is true. */
  portalActive: boolean;
  /** Absent until the packs_budget_referrals migration is run. */
  birthDate?: string | null;
  /** Unique code the client gives to people they bring, e.g. "PAF-7KQ2M". Set by the database. */
  referralCode?: string;
  createdAt: string;
  updatedAt: string;
};

/** A pack is "active" while it is the client's current pack; older ones are archived. */
export type PackStatus = "active" | "archived";

export type ClientPack = {
  id: ID;
  clientId: ID;
  /** Offered sessions included. */
  totalSessions: number;
  /** Sessions offered for a birthday. Absent until the birthdays migration is run. */
  giftSessions?: number;
  startDate: string;
  expiresAt: string | null;
  status: PackStatus;
  /** Standard, Gold, Premium or weekly; null for a custom number of sessions. */
  plan?: PackPlan | null;
  /** End-of-pack recap: signed by the client first, then by their coach. */
  recapClientSignedAt: string | null;
  recapCoachId: ID | null;
  recapCoachSignedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type SessionStatus = "completed" | "voided";

export type TrainingSession = {
  id: ID;
  clientId: ID;
  packId: ID;
  coachId: ID;
  /** Calendar date the session took place. */
  performedOn: string;
  /** When it was recorded in the dashboard. */
  recordedAt: string;
  status: SessionStatus;
  voidedAt: string | null;
  voidReason: string | null;
  /** One-time key sent with the confirmation, so a repeated submit is ignored. */
  requestId: string;
  /**
   * Client's answers, filled in by the coach when recording (null on older
   * sessions), then confirmed or corrected by the client when they sign.
   */
  feedbackExperience: string | null;
  feedbackDiscomfort: string | null;
  /** Client's rating of the coach, 1 to 10: see `ratingLevel`. */
  feedbackRating: number | null;
  /** The rating as the coach entered it, kept to compare with the signed one. */
  feedbackRatingByCoach: number | null;
  /** When the client signed the feedback from their space; locked from then on. */
  clientSignedAt: string | null;
  /** The client corrected the answers or the rating the coach entered. */
  clientChangedFeedback: boolean;
};

export type BookingStatus = "scheduled" | "cancelled";

/** A training session planned in advance, which the client can see and cancel. */
export type Booking = {
  id: ID;
  clientId: ID;
  packId: ID;
  coachId: ID;
  date: string;
  /** `HH:MM` */
  time: string;
  status: BookingStatus;
  cancelledAt: string | null;
  /** Only cancellations made by the client count towards their limit. */
  cancelledBy: "client" | "coach" | null;
  createdAt: string;
  updatedAt: string;
};

export type ConsultationStatus = "scheduled" | "completed" | "cancelled";

/**
 * Online payment: see supabase/migrations/20261213160000_consultation_payment.sql
 * and 20261215180000_consultation_payment_review.sql.
 */
export type PaymentStatus = "none" | "pending" | "submitted" | "paid" | "rejected" | "insufficient";
export type PaymentMethod = "wave" | "orange_money";

export type Consultation = {
  id: ID;
  clientId: ID | null;
  clientName: string;
  type: string;
  date: string;
  time: string;
  professionalId: ID;
  status: ConsultationStatus;
  notes: string;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod | null;
  paymentReference: string | null;
  paidAt: string | null;
  /** FCFA received so far, set when a payment is found insufficient. */
  paymentAmountReceived?: number | null;
  /** Secret of the client's booking link (online bookings only). */
  accessToken: string | null;
  /** Appointments asked from an online registration wait for an admin. */
  approval?: "pending" | "confirmed" | "rejected";
  createdAt: string;
  updatedAt: string;
};

export type DossierStatus = "draft" | "completed";

/**
 * The form filled in during a consultation (see lib/insights/dossier/schema.ts)
 * and, once finalised, its compte rendu. One per consultation.
 */
export type ConsultationDossier = {
  id: ID;
  consultationId: ID;
  clientId: ID | null;
  kind: "dossier" | "suivi" | "checking";
  /** Field key -> answer: see lib/insights/dossier/schema.ts. */
  answers: Record<string, string | string[]>;
  status: DossierStatus;
  completedAt: string | null;
  completedBy: ID | null;
  /** Last time the compte rendu was e-mailed, by whom and to which address. */
  sentAt: string | null;
  sentBy: ID | null;
  sentTo: string | null;
  createdBy: ID | null;
  createdAt: string;
  updatedAt: string;
};

/** Coach or client currently (or last) connected: see lib/insights/domain/presence.ts. */
export type Presence = {
  /** The coach's or client's id. */
  id: ID;
  kind: "coach" | "client";
  /** Last page opened, in plain words. */
  page: string | null;
  lastSeenAt: string;
  lastActiveAt: string;
  signedOutAt: string | null;
};

/** Sign-in, sign-out or page opened. */
export type UserEvent = {
  id: ID;
  personId: ID;
  kind: Presence["kind"];
  type: "login" | "logout" | "page";
  message: string;
  createdAt: string;
};

export type NotificationKind = "pack_warning" | "pack_urgent" | "pack_completed" | "booking_cancelled" | "low_rating" | "recap_to_sign" | "feedback_missing";

export type Notification = {
  id: ID;
  kind: NotificationKind;
  clientId: ID;
  packId: ID;
  remaining: number;
  total: number;
  /**
   * `${packId}:${remaining}` (one per pack and threshold), `cancel:${bookingId}`
   * `rating:${sessionId}`, `recap:${packId}` or `feedback:${sessionId}`. For `low_rating`, `remaining` holds the
   * rating out of `total` (10).
   */
  dedupeKey: string;
  createdAt: string;
  readAt: string | null;
};

export type ActivityType =
  | "session_recorded"
  | "session_voided"
  | "client_created"
  | "client_updated"
  | "pack_created"
  | "pack_updated"
  | "consultation_created"
  | "consultation_updated"
  | "booking_created"
  | "booking_cancelled"
  | "client_access_updated"
  | "feedback_signed"
  | "recap_signed"
  | "coach_updated"
  | "birthday_gift";

export type ActivityEntry = {
  id: ID;
  type: ActivityType;
  clientId: ID | null;
  coachId: ID;
  message: string;
  createdAt: string;
};
