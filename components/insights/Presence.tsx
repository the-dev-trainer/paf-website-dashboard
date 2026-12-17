"use client";

import { T, useTr } from "@/components/insights/i18n";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { sectionOf, type News } from "@/lib/insights/domain/news";
import { useToast } from "./Toaster";
import { BEAT_MS, IDLE_MS, PRESENCE_LABEL, type PresenceMap, type PresenceState } from "@/lib/insights/domain/presence";

/** Null where no status is shown, or when the status is unavailable: no dots. */
const PresenceContext = createContext<PresenceMap | null>(null);

const NO_NEWS: News = { counts: {}, birthdays: [] };
const NewsContext = createContext<News>(NO_NEWS);
/** Numbers of the sidebar and birthdays, kept up to date by the signal. */
export const useNews = () => useContext(NewsContext);
const UnreadContext = createContext<(n: number) => void>(() => {});
/** The open Messages page knows the number of unread messages before the next signal does. */
export const useSetUnreadMessages = () => useContext(UnreadContext);
/** Everyone's status, as this coach may see it. */
export const usePresence = () => useContext(PresenceContext);

type BeatAnswer = { states: PresenceMap | null; news: News & { fresh: boolean } };

/**
 * Tells the server this page is open: at once, on each page change, then every
 * minute, and as soon as the person comes back after being idle.
 */
function useBeat<A>(url: string, onAnswer: (answer: A, path: string) => void, onLost?: () => void) {
  const pathname = usePathname();
  const callback = useRef({ onAnswer, onLost });
  useEffect(() => {
    callback.current = { onAnswer, onLost };
  }, [onAnswer, onLost]);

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
        if (stopped) return;
        if (r.ok) callback.current.onAnswer((await r.json()) as A, pathname);
        else callback.current.onLost?.();
      } catch {
        // Offline for a moment: the next signal will do.
        if (!stopped) callback.current.onLost?.();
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
    // The browser knows when the network goes and comes back.
    const back = () => void send();
    const gone = () => callback.current.onLost?.();
    window.addEventListener("online", back);
    window.addEventListener("offline", gone);
    return () => {
      stopped = true;
      window.removeEventListener("online", back);
      window.removeEventListener("offline", gone);
      clearInterval(timer);
      for (const e of events) document.removeEventListener(e, touch, { capture: true });
    };
  }, [url, pathname]);
}

/** Around the coach dashboard: sends the coach's own signal and keeps every dot and number up to date. */
export function PresenceProvider({ initial, news: loaded, children }: { initial: PresenceMap | null; news: News; children: React.ReactNode }) {
  const router = useRouter();
  const [states, setStates] = useState(initial);
  const [news, setNews] = useState(loaded);
  // The page was reloaded or refreshed (after an action): its numbers are the latest.
  const [from, setFrom] = useState(loaded);
  if (from !== loaded) {
    setFrom(loaded);
    setNews(loaded);
  }
  useBeat<BeatAnswer>("/insights/presence", (answer, path) => {
    setStates(answer.states);
    setNews(answer.news);
    if (answer.news.fresh && sectionOf(path)) router.refresh();
  });
  const setUnread = useCallback(
    (n: number) => setNews((now) => (now.counts.messages === n ? now : { ...now, counts: { ...now.counts, messages: n } })),
    [],
  );
  return (
    <PresenceContext value={states}>
      <UnreadContext value={setUnread}>
        <NewsContext value={news}>{children}</NewsContext>
      </UnreadContext>
    </PresenceContext>
  );
}

/**
 * Around the client space: sends the client's signal and shows them their own
 * status (green while the server answers), never anyone else's. Also hears
 * about new messages, and sessions recorded meanwhile that wait for feedback.
 */
export function ClientPresence({ id, toGive, unread, children }: { id: string; toGive: number; unread: number; children: React.ReactNode }) {
  const router = useRouter();
  const toast = useToast();
  const [connected, setConnected] = useState(true);
  const known = useRef({ toGive, unread });
  useEffect(() => {
    known.current = { toGive, unread };
  }, [toGive, unread]);
  useBeat<{ toGive: number; unread: number }>(
    "/espace-client/presence",
    (answer, path) => {
      setConnected(true);
      const before = known.current;
      if (answer.toGive === before.toGive && answer.unread === before.unread) return;
      if (answer.toGive > before.toGive) toast({ tone: "warning", title: "Nouvelle séance enregistrée", body: "Donnez votre avis dans « Mes avis »." });
      if (answer.unread > before.unread && path !== "/espace-client/messages") toast({ tone: "success", title: "Nouveau message", body: "L’équipe PAF vous a écrit." });
      known.current = answer;
      router.refresh();
    },
    () => setConnected(false),
  );
  return <PresenceContext value={connected ? { [id]: "online" } : {}}>{children}</PresenceContext>;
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

/** The state in words, with when the person was last seen if they are gone. `short`: the state alone. */
export function PresenceText({ id, lastSeen, page, short }: { id: string; lastSeen: string | null; page: string | null; short?: boolean }) {
  const states = useContext(PresenceContext);
  const state = states?.[id] ?? "offline";
  const detail = short ? null : state === "offline" ? (lastSeen ? `vu ${lastSeen}` : "jamais vu") : page;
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
