/** Who is connected: shared by the server and the status dots. */

export type PresenceState = "online" | "idle" | "offline";

/** Coach or client id -> state. People not in the map are offline. */
export type PresenceMap = Record<string, "online" | "idle">;

/** An open page sends a signal this often. */
export const BEAT_MS = 60_000;
/** No click, key, scroll or pointer move for this long: idle. */
export const IDLE_MS = 5 * 60_000;
/** No signal for this long (page closed, computer asleep): disconnected. */
export const OFFLINE_MS = 150_000;

export const PRESENCE_LABEL: Record<PresenceState, string> = {
  online: "Connecté",
  idle: "Inactif",
  offline: "Déconnecté",
};

export function presenceState(
  p: { lastSeenAt: string; lastActiveAt: string; signedOutAt: string | null } | null | undefined,
  now = Date.now(),
): PresenceState {
  if (!p || p.signedOutAt || now - Date.parse(p.lastSeenAt) > OFFLINE_MS) return "offline";
  return now - Date.parse(p.lastActiveAt) > IDLE_MS ? "idle" : "online";
}
