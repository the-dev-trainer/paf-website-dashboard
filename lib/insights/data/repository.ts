import type {
  ActivityEntry,
  Client,
  ClientPack,
  Coach,
  Consultation,
  ID,
  Notification,
  TrainingSession,
} from "../types";

type New<T> = Omit<T, "id">;

/**
 * Storage contract for PAF Insights.
 *
 * The dashboard only ever talks to this interface. Today it is backed by a
 * local JSON file (json-store.ts); a Supabase implementation can replace it
 * without touching services, pages or components.
 */
export interface InsightsRepository {
  coaches: {
    list(): Promise<Coach[]>;
    get(id: ID): Promise<Coach | null>;
    findByEmail(email: string): Promise<Coach | null>;
    update(id: ID, patch: Partial<New<Coach>>): Promise<Coach>;
  };
  clients: {
    list(): Promise<Client[]>;
    get(id: ID): Promise<Client | null>;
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
  consultations: {
    list(): Promise<Consultation[]>;
    get(id: ID): Promise<Consultation | null>;
    create(data: New<Consultation>): Promise<Consultation>;
    update(id: ID, patch: Partial<New<Consultation>>): Promise<Consultation>;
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
  /**
   * Run several operations atomically (one read, one write for the JSON
   * store; a Postgres transaction or RPC with Supabase).
   */
  transaction<T>(fn: (tx: InsightsRepository) => Promise<T>): Promise<T>;
  /** Development only: restore the demonstration data. */
  reset(): Promise<void>;
}
