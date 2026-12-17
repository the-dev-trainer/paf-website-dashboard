"use client";

import { useEffect, useEffectEvent, useRef, useState, useTransition } from "react";
import { T, useTr } from "@/components/insights/i18n";
import { btn, inputCls } from "@/components/insights/ui";
import { CHAT_MS, MESSAGE_MAX, type ChatMessage } from "@/lib/insights/domain/messages";

/**
 * Calls `fn` at once, then every few seconds while the page is visible. At
 * once, because Next.js shows a page again as it was when someone comes back.
 */
export function usePolling(on: boolean, fn: () => void) {
  const tick = useEffectEvent(() => {
    if (document.visibilityState === "visible") fn();
  });
  useEffect(() => {
    if (!on) return;
    const run = () => tick();
    run();
    const timer = setInterval(run, CHAT_MS);
    document.addEventListener("visibilitychange", run);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", run);
    };
  }, [on]);
}

/**
 * A conversation between one client and the admins, on both sides. It asks for
 * new messages every few seconds while the page is visible.
 */
export function Chat<A extends { messages: ChatMessage[] }>({
  side,
  initial,
  load,
  send,
  onAnswer,
  empty,
  closed,
}: {
  side: "client" | "admin";
  initial: ChatMessage[];
  /** Asks the server for the conversation; null if it could not. */
  load: () => Promise<A | null>;
  send: (body: string) => Promise<{ ok: boolean; message?: string }>;
  onAnswer?: (answer: A) => void;
  empty: string;
  /** Why nothing can be written, if so. */
  closed?: string;
}) {
  const tr = useTr();
  const [messages, setMessages] = useState(initial);
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const inFlight = useRef(false);
  const alive = useRef(true);
  const list = useRef<HTMLOListElement>(null);

  const refresh = async () => {
    const answer = await load().catch(() => null);
    if (!answer || !alive.current) return;
    setMessages(answer.messages);
    onAnswer?.(answer);
  };
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  usePolling(true, () => {
    if (!inFlight.current) void refresh();
  });

  // Follow the conversation when something is added.
  const last = messages.at(-1)?.id;
  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight });
  }, [last]);

  const submit = () => {
    if (inFlight.current || !body.trim()) return;
    inFlight.current = true;
    setError(null);
    start(async () => {
      try {
        const r = await send(body);
        if (r.ok) {
          setBody("");
          await refresh();
        } else setError(r.message ?? "Le message n’a pas pu être envoyé.");
      } catch {
        setError("Le message n’a pas pu être envoyé.");
      } finally {
        inFlight.current = false;
      }
    });
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <ol ref={list} aria-live="polite" aria-label={tr("Conversation")} className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-5 sm:px-5">
        {messages.length === 0 && <li className="py-10 text-center text-sm text-in-muted"><T>{empty}</T></li>}
        {messages.map((m) => {
          const mine = m.fromClient === (side === "client");
          return (
            <li key={m.id} className={`flex flex-col ${mine ? "items-end" : "items-start"}`}>
              <p
                className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed break-words whitespace-pre-wrap sm:max-w-[70%] ${
                  mine ? "rounded-br-md bg-in-accent text-in-accent-fg" : "rounded-bl-md bg-in-subtle"
                }`}
              >
                {m.body}
              </p>
              <p className="mt-1 px-1 text-[0.7rem] text-in-faint">
                {m.author && (!mine || side === "admin") && `${m.author} · `}
                <T>{m.when}</T>
              </p>
            </li>
          );
        })}
      </ol>

      {closed ? (
        <p className="border-t border-in-border px-5 py-4 text-sm text-in-muted"><T>{closed}</T></p>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
          className="border-t border-in-border p-3 sm:p-4"
        >
          {error && <p role="alert" className="mb-2 text-[0.8rem] text-in-urgent"><T>{error}</T></p>}
          <div className="flex items-end gap-2">
            <textarea
              aria-label={tr("Votre message")}
              placeholder={tr("Votre message")}
              rows={2}
              maxLength={MESSAGE_MAX}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  submit();
                }
              }}
              className={`${inputCls} h-auto flex-1 resize-none py-2.5`}
            />
            <button type="submit" disabled={pending || !body.trim()} className={btn("primary")}>
              <T>{pending ? "Envoi…" : "Envoyer"}</T>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

/** Asks a route of this site for the latest messages. */
export async function fetchChat<A>(url: string, body: unknown): Promise<A | null> {
  const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), redirect: "manual" });
  return r.ok ? ((await r.json()) as A) : null;
}
