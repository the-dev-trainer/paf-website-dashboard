import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import type { InsightsRepository } from "./repository";
import { createSeed, type InsightsDb } from "./seed";

/**
 * Local development store: one JSON file in `.data/` (gitignored).
 * Every operation runs under an in-process lock, and writes go through a
 * temporary file + rename so the file is never left half-written.
 * Not meant for production or serverless hosting (read-only filesystem).
 */

const DATA_DIR = path.join(process.cwd(), ".data");
const DATA_FILE = path.join(DATA_DIR, "insights-dev.json");

let queue: Promise<unknown> = Promise.resolve();
function locked<T>(fn: () => Promise<T>): Promise<T> {
  const run = queue.then(fn, fn);
  queue = run.catch(() => undefined);
  return run;
}

async function load(): Promise<InsightsDb> {
  try {
    return JSON.parse(await readFile(DATA_FILE, "utf8")) as InsightsDb;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    const seed = createSeed();
    await save(seed);
    return seed;
  }
}

async function save(db: InsightsDb) {
  await mkdir(DATA_DIR, { recursive: true });
  const tmp = `${DATA_FILE}.${process.pid}.tmp`;
  await writeFile(tmp, JSON.stringify(db, null, 2), "utf8");
  await rename(tmp, DATA_FILE);
}

type Exec = <T>(fn: (db: InsightsDb) => T, write: boolean) => Promise<T>;

type Row = { id: string };
const now = () => new Date().toISOString();
const clone = <T>(v: T): T => structuredClone(v);

function table<T extends Row>(exec: Exec, pick: (db: InsightsDb) => T[], name: string) {
  return {
    list: () => exec((db) => clone(pick(db)), false),
    get: (id: string) => exec((db) => clone(pick(db).find((r) => r.id === id) ?? null), false),
    create: (data: Omit<T, "id">) =>
      exec((db) => {
        const row = { ...data, id: randomUUID() } as T;
        pick(db).push(row);
        return clone(row);
      }, true),
    update: (id: string, patch: Partial<Omit<T, "id">>) =>
      exec((db) => {
        const rows = pick(db);
        const i = rows.findIndex((r) => r.id === id);
        if (i === -1) throw new Error(`${name} introuvable : ${id}`);
        const extra = "updatedAt" in rows[i] ? { updatedAt: now() } : {};
        rows[i] = { ...rows[i], ...extra, ...patch };
        return clone(rows[i]);
      }, true),
  };
}

function makeRepo(exec: Exec): Omit<InsightsRepository, "transaction" | "reset"> {
  const coaches = table(exec, (db) => db.coaches, "Coach");
  const clients = table(exec, (db) => db.clients, "Client");
  const packs = table(exec, (db) => db.packs, "Pack");
  const sessions = table(exec, (db) => db.sessions, "Séance");
  const consultations = table(exec, (db) => db.consultations, "Consultation");
  const notifications = table(exec, (db) => db.notifications, "Notification");
  const activity = table(exec, (db) => db.activity, "Activité");

  return {
    coaches: {
      ...coaches,
      findByEmail: (email) =>
        exec(
          (db) => clone(db.coaches.find((c) => c.email?.toLowerCase() === email.trim().toLowerCase()) ?? null),
          false,
        ),
    },
    clients,
    packs: {
      ...packs,
      listByClient: (clientId) => exec((db) => clone(db.packs.filter((p) => p.clientId === clientId)), false),
    },
    sessions: {
      ...sessions,
      list: (filter = {}) =>
        exec(
          (db) =>
            clone(
              db.sessions.filter(
                (s) =>
                  (!filter.clientId || s.clientId === filter.clientId) && (!filter.packId || s.packId === filter.packId),
              ),
            ),
          false,
        ),
      findByRequestId: (requestId) =>
        exec((db) => clone(db.sessions.find((s) => s.requestId === requestId) ?? null), false),
    },
    consultations,
    notifications: {
      ...notifications,
      findByDedupeKey: (key) => exec((db) => clone(db.notifications.find((n) => n.dedupeKey === key) ?? null), false),
    },
    activity: {
      list: ({ clientId, limit } = {}) =>
        exec((db) => {
          const rows = db.activity
            .filter((a) => !clientId || a.clientId === clientId)
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
          return clone(limit ? rows.slice(0, limit) : rows);
        }, false),
      create: activity.create,
    },
  };
}

/** Each standalone call: lock, read, run, write if needed. */
const standaloneExec: Exec = (fn, write) =>
  locked(async () => {
    const db = await load();
    const result = fn(db);
    if (write) await save(db);
    return result;
  });

export const jsonRepository: InsightsRepository = {
  ...makeRepo(standaloneExec),
  transaction: (fn) =>
    locked(async () => {
      const db = await load();
      const working = structuredClone(db);
      let dirty = false;
      const tx: InsightsRepository = {
        ...makeRepo(async (op, write) => {
          if (write) dirty = true;
          return op(working);
        }),
        transaction: () => {
          throw new Error("Transactions imbriquées non prises en charge.");
        },
        reset: () => {
          throw new Error("reset() n’est pas disponible dans une transaction.");
        },
      };
      // If fn throws, `working` is discarded and nothing is written.
      const result = await fn(tx);
      if (dirty) await save(working);
      return result;
    }),
  reset: () => locked(() => save(createSeed())),
};
