/**
 * PAF Insights domain entities.
 *
 * These shapes mirror the future Supabase tables (coaches, clients,
 * client_packs, training_sessions, consultations, notifications,
 * activity_log). Dates are ISO strings: `YYYY-MM-DD` for calendar dates,
 * full ISO timestamps for moments in time.
 */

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
  createdAt: string;
  updatedAt: string;
};

/** A pack is "active" while it is the client's current pack; older ones are archived. */
export type PackStatus = "active" | "archived";

export type ClientPack = {
  id: ID;
  clientId: ID;
  totalSessions: number;
  startDate: string;
  expiresAt: string | null;
  status: PackStatus;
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

/** Online payment: see supabase/migrations/20261213160000_consultation_payment.sql. */
export type PaymentStatus = "none" | "pending" | "submitted" | "paid";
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
  /** Secret of the client's booking link (online bookings only). */
  accessToken: string | null;
  createdAt: string;
  updatedAt: string;
};

export type NotificationKind = "pack_warning" | "pack_urgent" | "pack_completed" | "booking_cancelled";

export type Notification = {
  id: ID;
  kind: NotificationKind;
  clientId: ID;
  packId: ID;
  remaining: number;
  total: number;
  /** `${packId}:${remaining}` (one per pack and threshold) or `cancel:${bookingId}`. */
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
  | "client_access_updated";

export type ActivityEntry = {
  id: ID;
  type: ActivityType;
  clientId: ID | null;
  coachId: ID;
  message: string;
  createdAt: string;
};
