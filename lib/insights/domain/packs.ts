import type { ClientPack, NotificationKind, TrainingSession } from "../types";

/** Standard maximum pack size. */
export const MAX_PACK_SESSIONS = 12;

/** Pack sizes offered in the forms. */
export const PACK_SIZES = [12, 10, 8, 6, 4, 1] as const;

export const packLabel = (total: number) => (total === 1 ? "Séance unique" : `Pack ${total} séances`);

/** Size of the pack the client bought, without the sessions offered. */
export const boughtSessions = (pack: Pick<ClientPack, "totalSessions" | "giftSessions">) => pack.totalSessions - (pack.giftSessions ?? 0);

export type PackLevel = "normal" | "warning" | "urgent" | "completed";

/** 3 and more: normal · 2: warning · 1: urgent · 0: completed. */
export function packLevel(remaining: number): PackLevel {
  if (remaining <= 0) return "completed";
  if (remaining === 1) return "urgent";
  if (remaining === 2) return "warning";
  return "normal";
}

export const LEVEL_TO_NOTIFICATION: Record<Exclude<PackLevel, "normal">, NotificationKind> = {
  warning: "pack_warning",
  urgent: "pack_urgent",
  completed: "pack_completed",
};

export type PackProgress = {
  total: number;
  completed: number;
  remaining: number;
  level: PackLevel;
  /** 0 to 1 */
  ratio: number;
};

/** Completed sessions are always counted from the session log, never stored separately. */
export function packProgress(pack: ClientPack, sessions: TrainingSession[]): PackProgress {
  const completed = sessions.filter((s) => s.packId === pack.id && s.status === "completed").length;
  const remaining = Math.max(0, pack.totalSessions - completed);
  return {
    total: pack.totalSessions,
    completed,
    remaining,
    level: packLevel(remaining),
    ratio: pack.totalSessions > 0 ? Math.min(1, completed / pack.totalSessions) : 0,
  };
}

/**
 * The alert a change triggers, if any: only when the remaining count goes
 * down and lands on a threshold (2, 1 or 0). Going back up never alerts.
 */
export function crossedThreshold(before: number, after: number): NotificationKind | null {
  if (after >= before) return null;
  const level = packLevel(after);
  return level === "normal" ? null : LEVEL_TO_NOTIFICATION[level];
}

export const isExpired = (pack: ClientPack, today: string) => !!pack.expiresAt && pack.expiresAt < today;
