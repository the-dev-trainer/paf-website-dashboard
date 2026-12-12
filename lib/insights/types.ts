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

export type ConsultationStatus = "scheduled" | "completed" | "cancelled";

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
  createdAt: string;
  updatedAt: string;
};

export type NotificationKind = "pack_warning" | "pack_urgent" | "pack_completed";

export type Notification = {
  id: ID;
  kind: NotificationKind;
  clientId: ID;
  packId: ID;
  remaining: number;
  total: number;
  /** `${packId}:${remaining}`: one notification per pack and threshold. */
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
  | "consultation_updated";

export type ActivityEntry = {
  id: ID;
  type: ActivityType;
  clientId: ID | null;
  coachId: ID;
  message: string;
  createdAt: string;
};
