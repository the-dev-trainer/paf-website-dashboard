"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { sendMessageAction } from "@/app/(insights)/insights/actions";
import { Chat, fetchChat, usePolling } from "@/components/messages/Chat";
import type { ChatMessage, Conversation } from "@/lib/insights/domain/messages";
import { T, useTr } from "./i18n";
import { IconArrowLeft, IconMail } from "./icons";
import { PresenceText, usePresence, useSetUnreadMessages } from "./Presence";
import { Avatar, EmptyState, inputCls } from "./ui";

type Answer = { messages: ChatMessage[]; conversations: Conversation[] };
const RANK = { online: 0, idle: 1, offline: 2 };

/** Clients on the left (who is connected, unread messages), the open conversation on the right. */
export function AdminMessages({ conversations: loaded, open, messages }: { conversations: Conversation[]; open: string | null; messages: ChatMessage[] }) {
  const tr = useTr();
  const states = usePresence();
  const [conversations, setConversations] = useState(loaded);
  const [from, setFrom] = useState(loaded);
  if (from !== loaded) {
    setFrom(loaded);
    setConversations(loaded);
  }
  const setUnread = useSetUnreadMessages();
  const waiting = conversations.reduce((n, c) => n + c.unread, 0);
  useEffect(() => setUnread(waiting), [waiting, setUnread]);
  const [query, setQuery] = useState("");
  const [onlineOnly, setOnlineOnly] = useState(false);

  const stateOf = (id: string) => states?.[id] ?? "offline";
  const online = conversations.filter((c) => stateOf(c.clientId) === "online").length;
  const shown = conversations
    .filter((c) => c.name.toLowerCase().includes(query.trim().toLowerCase()))
    .filter((c) => !onlineOnly || stateOf(c.clientId) !== "offline")
    // Unread first, then whoever is connected; the server already put the latest messages first.
    .sort((a, b) => Number(b.unread > 0) - Number(a.unread > 0) || RANK[stateOf(a.clientId)] - RANK[stateOf(b.clientId)]);
  const current = conversations.find((c) => c.clientId === open);
  // An open conversation brings the list with it.
  usePolling(!current, () => {
    fetchChat<Answer>("/insights/messages/flux", { clientId: null }).then((a) => a && setConversations(a.conversations), () => {});
  });

  return (
    <div className="grid h-[calc(100svh-11.5rem)] min-h-[28rem] overflow-hidden rounded-xl border border-in-border bg-in-surface lg:grid-cols-[20rem_minmax(0,1fr)]">
      <section className={`min-h-0 flex-col border-in-border lg:flex lg:border-r ${current ? "hidden" : "flex"}`}>
        <div className="space-y-2.5 border-b border-in-border p-3">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label={tr("Rechercher un client")}
            placeholder={tr("Rechercher un client")}
            className={inputCls}
          />
          <label className="flex items-center gap-2 px-1 text-[0.8rem] text-in-muted">
            <input type="checkbox" checked={onlineOnly} onChange={(e) => setOnlineOnly(e.target.checked)} className="h-4 w-4 accent-[var(--in-accent)]" />
            <T>Connectés seulement ({online})</T>
          </label>
        </div>
        {shown.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-in-muted"><T>{onlineOnly ? "Aucun client connecté" : "Aucun client"}</T></p>
        ) : (
          <ul className="min-h-0 flex-1 divide-y divide-in-border overflow-y-auto">
            {shown.map((c) => (
              <li key={c.clientId}>
                <Link
                  href={`/insights/messages?client=${c.clientId}`}
                  aria-current={c.clientId === open ? "true" : undefined}
                  className={`flex items-center gap-3 px-4 py-3 transition-colors ${c.clientId === open ? "bg-in-accent-soft" : "hover:bg-in-subtle"}`}
                >
                  <Avatar name={c.name} size={36} presenceId={c.clientId} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{c.name}</span>
                    <span className={`block truncate text-xs ${c.unread > 0 ? "font-semibold" : "text-in-muted"}`}>
                      {c.last ? (c.last.fromClient ? c.last.body : <><T>Vous :</T> {c.last.body}</>) : <PresenceText id={c.clientId} lastSeen={null} page={null} short />}
                    </span>
                  </span>
                  {c.unread > 0 && (
                    <span
                      aria-label={tr(`${c.unread} non lus`)}
                      className="flex h-5 min-w-5 items-center justify-center rounded-full bg-in-accent px-1.5 text-[0.68rem] font-semibold text-in-accent-fg tabular-nums"
                    >
                      {c.unread}
                    </span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {current ? (
        <section className="flex min-h-0 flex-col">
          <header className="flex items-center gap-3 border-b border-in-border px-4 py-3">
            <Link href="/insights/messages" aria-label={tr("Retour aux conversations")} className="rounded-md p-1.5 text-in-muted hover:text-in-fg lg:hidden">
              <IconArrowLeft />
            </Link>
            <Avatar name={current.name} size={36} presenceId={current.clientId} />
            <div className="min-w-0 flex-1">
              <Link href={`/insights/clients/${current.clientId}`} className="block truncate text-sm font-semibold hover:underline">
                {current.name}
              </Link>
              <p className="text-xs text-in-muted"><PresenceText id={current.clientId} lastSeen={null} page={null} short /></p>
            </div>
          </header>
          <Chat<Answer>
            key={current.clientId}
            side="admin"
            initial={messages}
            load={() => fetchChat<Answer>("/insights/messages/flux", { clientId: current.clientId })}
            send={(body) => sendMessageAction(current.clientId, body)}
            onAnswer={(a) => setConversations(a.conversations)}
            empty="Aucun message avec ce client. Écrivez le premier."
            closed={current.reachable ? undefined : "Ce client n’a pas d’accès actif à son espace : il ne verrait pas votre message."}
          />
        </section>
      ) : (
        <section className="hidden items-center justify-center lg:flex">
          <EmptyState icon={<IconMail />} title="Choisissez un client" text="Vos messages arrivent directement dans son espace client." />
        </section>
      )}
    </div>
  );
}
