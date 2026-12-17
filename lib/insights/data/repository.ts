import type {
  ActivityEntry,
  Booking,
  Client,
  ClientPack,
  Coach,
  Consultation,
  ConsultationDossier,
  ID,
  Notification,
  Presence,
  TrainingSession,
  UserEvent,
} from "../types";

type New<T> = Omit<T, "id">;

/**
 * Storage contract for PAF Insights.
 *
 * The dashboard only ever talks to this interface. It is backed by
 * Supabase (supabase-store.ts); services, pages and components never
 * call Supabase directly.
 */
export interface InsightsRepository {
  coaches: {
    list(): Promise<Coach[]>;
    get(id: ID): Promise<Coach | null>;
    findByEmail(email: string): Promise<Coach | null>;
    findByUserId(userId: ID): Promise<Coach | null>;
    create(data: New<Coach>): Promise<Coach>;
    update(id: ID, patch: Partial<New<Coach>>): Promise<Coach>;
  };
  clients: {
    list(): Promise<Client[]>;
    get(id: ID): Promise<Client | null>;
    findByEmail(email: string): Promise<Client | null>;
    findByUserId(userId: ID): Promise<Client | null>;
    create(data: New<Client>): Promise<Client>;
    update(id: ID, patch: Partial<New<Client>>): Promise<Client>;
  };
  packs: {
    list(): Promise<ClientPack[]>;
    listByClient(clientId: ID): Promise<ClientPack[]>;
    get(id: ID): Promise<ClientPack | null>;
    create(data: New<ClientPack>): Promise<ClientPack>;
    update(id: ID, patch: Partial<New<ClientPack>>): Promise<ClientPack>;
  };
  sessions: {
    list(filter?: { clientId?: ID; packId?: ID }): Promise<TrainingSession[]>;
    get(id: ID): Promise<TrainingSession | null>;
    findByRequestId(requestId: string): Promise<TrainingSession | null>;
    create(data: New<TrainingSession>): Promise<TrainingSession>;
    update(id: ID, patch: Partial<New<TrainingSession>>): Promise<TrainingSession>;
  };
  bookings: {
    list(filter?: { clientId?: ID; packId?: ID }): Promise<Booking[]>;
    get(id: ID): Promise<Booking | null>;
    create(data: New<Booking>): Promise<Booking>;
    update(id: ID, patch: Partial<New<Booking>>): Promise<Booking>;
  };
  consultations: {
    list(): Promise<Consultation[]>;
    get(id: ID): Promise<Consultation | null>;
    findByAccessToken(token: string): Promise<Consultation | null>;
    create(data: New<Consultation>): Promise<Consultation>;
    update(id: ID, patch: Partial<New<Consultation>>): Promise<Consultation>;
  };
  dossiers: {
    list(filter?: { clientId?: ID }): Promise<ConsultationDossier[]>;
    get(id: ID): Promise<ConsultationDossier | null>;
    findByConsultation(consultationId: ID): Promise<ConsultationDossier | null>;
    create(data: New<ConsultationDossier>): Promise<ConsultationDossier>;
    update(id: ID, patch: Partial<New<ConsultationDossier>>): Promise<ConsultationDossier>;
  };
  notifications: {
    list(): Promise<Notification[]>;
    get(id: ID): Promise<Notification | null>;
    findByDedupeKey(key: string): Promise<Notification | null>;
    create(data: New<Notification>): Promise<Notification>;
    update(id: ID, patch: Partial<New<Notification>>): Promise<Notification>;
  };
  activity: {
    list(filter?: { clientId?: ID; limit?: number }): Promise<ActivityEntry[]>;
    create(data: New<ActivityEntry>): Promise<ActivityEntry>;
  };
  presence: {
    list(): Promise<Presence[]>;
    get(id: ID): Promise<Presence | null>;
    /** Creates the row, or changes only the given columns. */
    save(data: Pick<Presence, "id" | "kind"> & Partial<Presence>): Promise<void>;
  };
  events: {
    /** Newest first. */
    list(limit: number): Promise<UserEvent[]>;
    create(data: New<UserEvent>): Promise<UserEvent>;
    deleteBefore(isoTimestamp: string): Promise<void>;
  };
  /**
   * Groups the operations of one business action. With Supabase the steps
   * run one after another (the REST API has no multi-statement transaction);
   * the rules that must never break under concurrency (pack capacity,
   * cancellation limit, one active pack, one notification per threshold,
   * one session per confirmation) are enforced by the database itself.
   */
  transaction<T>(fn: (tx: InsightsRepository) => Promise<T>): Promise<T>;
}
