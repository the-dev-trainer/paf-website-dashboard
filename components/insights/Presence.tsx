"use client";

import { T, useTr } from "@/components/insights/i18n";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { BEAT_MS, IDLE_MS, PRESENCE_LABEL, type PresenceMap, type PresenceState } from "@/lib/insights/domain/presence";

/** Null outside the coach dashboard, or when the status is unavailable: no dots. */
const PresenceContext = createContext<PresenceMap | null>(null);

/**
 * Tells the server this page is open: at once, on each page change, then every
 * minute, and as soon as the person comes back after being idle.
 */
function useBeat(url: string, onStates?: (states: PresenceMap | null) => void) {
  const pathname = usePathname();
  const callback = useRef(onStates);
  useEffect(() => {
    callback.current = onStates;
  }, [onStates]);

  useEffect(() => {
    let stopped = false;
    // Opening a page counts as activity.
    let active = document.visibilityState === "visible";
    let lastActive = Date.now();

    const send = async () => {
      const body = JSON.stringify({ active, path: pathname });
      active = false;
      try {
        const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body, redirect: "manual" });
        if (!r.ok || stopped || !callback.current) return;
        callback.current(((await r.json()) as { states: PresenceMap | null }).states);
      } catch {
        // Offline for a moment: the next signal will do.
      }
    };
    const touch = () => {
      if (document.visibilityState !== "visible") return;
      const wasIdle = Date.now() - lastActive > IDLE_MS;
      lastActive = Date.now();
      active = true;
      if (wasIdle) void send();
    };

    void send();
    const timer = setInterval(send, BEAT_MS);
    const events = ["pointerdown", "pointermove", "keydown", "scroll", "visibilitychange"] as const;
    for (const e of events) document.addEventListener(e, touch, { passive: true, capture: true });
    return () => {
      stopped = true;
      clearInterval(timer);
      for (const e of events) document.removeEventListener(e, touch, { capture: true });
    };
  }, [url, pathname]);
}

/** Around the coach dashboard: sends the coach's own signal and keeps every dot up to date. */
export function PresenceProvider({ initial, children }: { initial: PresenceMap | null; children: React.ReactNode }) {
  const [states, setStates] = useState(initial);
  useBeat("/insights/presence", setStates);
  return <PresenceContext value={states}>{children}</PresenceContext>;
}

/** In the client space: sends the client's signal, shows nothing. */
export function ClientPresence() {
  useBeat("/espace-client/presence");
  return null;
}

const DOT: Record<PresenceState, string> = { online: "bg-[#22c55e]", idle: "bg-[#facc15]", offline: "bg-[#ef4444]" };

/** Green: connected · yellow: idle · red: disconnected. Sits on the corner of an avatar. */
export function PresenceDot({ id, size }: { id: string; size: number }) {
  const tr = useTr();
  const states = useContext(PresenceContext);
  if (!states) return null;
  const state = states[id] ?? "offline";
  const dot = Math.max(9, Math.round(size * 0.28));
  return (
    <span
      title={tr(PRESENCE_LABEL[state])}
      className={`absolute -right-0.5 -bottom-0.5 rounded-full ring-2 ring-in-surface ${DOT[state]}`}
      style={{ width: dot, height: dot }}
    >
      <span className="sr-only"><T>{PRESENCE_LABEL[state]}</T></span>
    </span>
  );
}

/** The state in words, with when the person was last seen if they are gone. */
export function PresenceText({ id, lastSeen, page }: { id: string; lastSeen: string | null; page: string | null }) {
  const states = useContext(PresenceContext);
  const state = states?.[id] ?? "offline";
  const detail = state === "offline" ? (lastSeen ? `vu ${lastSeen}` : "jamais vu") : page;
  return (
    <>
      <T>{PRESENCE_LABEL[state]}
      {detail && ` · ${detail}`}</T>
    </>
  );
}

/** Reloads the data of the current page every minute while it is visible. */
export function AutoRefresh() {
  const router = useRouter();
  useEffect(() => {
    const timer = setInterval(() => document.visibilityState === "visible" && router.refresh(), BEAT_MS);
    return () => clearInterval(timer);
  }, [router]);
  return null;
}
