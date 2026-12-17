"use client";

import { T, useTr } from "@/components/insights/i18n";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useRef, useState } from "react";
import { signOut } from "@/app/(insights)/connexion/actions";
import { markAllNotificationsReadAction, openNotificationAction } from "@/app/(insights)/insights/actions";
import { IconBell, IconChevronDown, IconLogout, IconMenu, IconSettings } from "./icons";
import { Avatar } from "./ui";
import { useDismiss } from "./useDismiss";

export type TopbarNotification = {
  id: string;
  title: string;
  body: string;
  when: string;
  unread: boolean;
  tone: "warn" | "urgent" | "done";
};

export type TopbarCoach = { id: string; name: string; title: string; email: string | null; avatar: string | null };

function pageTitle(path: string): string {
  if (path === "/insights") return "Vue d’ensemble";
  if (path === "/insights/clients/nouveau") return "Nouveau client";
  if (/^\/insights\/clients\/[^/]+\/modifier$/.test(path)) return "Modifier le client";
  if (path.startsWith("/insights/clients/")) return "Fiche client";
  if (path.startsWith("/insights/clients")) return "Clients";
  if (path.startsWith("/insights/messages")) return "Messages";
  if (path.startsWith("/insights/consultations")) return "Consultations";
  if (path.startsWith("/insights/coachs")) return "Coachs";
  if (path.startsWith("/insights/connexions")) return "Connexions";
  if (path.startsWith("/insights/notifications")) return "Notifications";
  if (path.startsWith("/insights/parametres")) return "Paramètres";
  return "PAF Insights";
}

const TONE_DOT = { warn: "bg-in-warn", urgent: "bg-in-urgent", done: "bg-in-done" };

export function Topbar({
  coach,
  dateLabel,
  notifications,
  unread,
  onMenu,
}: {
  coach: TopbarCoach;
  dateLabel: string;
  notifications: TopbarNotification[];
  unread: number;
  onMenu: () => void;
}) {
  const tr = useTr();
  const pathname = usePathname();
  const [open, setOpen] = useState<"bell" | "profile" | null>(null);
  const bellRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(null), []);
  useDismiss(bellRef, open === "bell", close);
  useDismiss(profileRef, open === "profile", close);

  return (
    <header className="sticky top-0 z-30 border-b border-in-border bg-in-bg/90 backdrop-blur-md">
      <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={onMenu}
          aria-label={tr("Ouvrir le menu")}
          aria-controls="insights-sidebar"
          className="-ml-1 rounded-lg p-2 text-in-muted transition-colors hover:bg-in-subtle hover:text-in-fg lg:hidden"
        >
          <IconMenu />
        </button>

        <div className="min-w-0 flex-1">
          <p className="truncate text-[0.95rem] font-semibold"><T>{pageTitle(pathname)}</T></p>
          <p className="hidden truncate text-xs text-in-muted first-letter:uppercase sm:block"><T>{dateLabel}</T></p>
        </div>

        {/* Notifications */}
        <div ref={bellRef} className="relative">
          <button
            type="button"
            onClick={() => setOpen(open === "bell" ? null : "bell")}
            aria-expanded={open === "bell"}
            aria-haspopup="true"
            aria-label={tr(unread ? `Notifications, ${unread} non lues` : "Notifications")}
            className="relative flex h-10 w-10 items-center justify-center rounded-lg text-in-muted transition-colors hover:bg-in-subtle hover:text-in-fg"
          >
            <IconBell className="h-5 w-5" />
            {unread > 0 && (
              <span className="absolute top-1.5 right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-in-urgent px-1 text-[0.6rem] font-semibold text-white tabular-nums ring-2 ring-in-bg">
                {unread > 9 ? "9+" : unread}
              </span>
            )}
          </button>

          {open === "bell" && (
            <div className="absolute right-0 mt-2 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-in-border bg-in-surface shadow-[0_24px_60px_-24px_rgb(10_10_20/0.45)]">
              <div className="flex items-center justify-between border-b border-in-border px-4 py-3">
                <p className="text-sm font-semibold"><T>Notifications</T></p>
                {unread > 0 && (
                  <form action={markAllNotificationsReadAction}>
                    <button type="submit" className="text-xs font-medium text-in-accent-text hover:underline">
                      <T>Tout marquer comme lu</T>
                    </button>
                  </form>
                )}
              </div>
              {notifications.length === 0 ? (
                <p className="px-4 py-8 text-center text-sm text-in-muted"><T>Aucune notification pour le moment.</T></p>
              ) : (
                <ul className="max-h-[22rem] divide-y divide-in-border overflow-y-auto">
                  {notifications.map((n) => (
                    <li key={n.id}>
                      <form action={openNotificationAction.bind(null, n.id)}>
                        <button
                          type="submit"
                          onClick={close}
                          className={`flex w-full gap-3 px-4 py-3 text-left transition-colors hover:bg-in-subtle ${n.unread ? "" : "opacity-65"}`}
                        >
                          <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.unread ? TONE_DOT[n.tone] : "bg-in-border"}`} />
                          <span className="min-w-0">
                            <span className="block text-[0.8rem] font-semibold"><T>{n.title}</T></span>
                            <span className="mt-0.5 block text-[0.8rem] leading-snug text-in-muted"><T>{n.body}</T></span>
                            <span className="mt-1 block text-[0.7rem] text-in-faint"><T>{n.when}</T></span>
                          </span>
                        </button>
                      </form>
                    </li>
                  ))}
                </ul>
              )}
              <Link
                href="/insights/notifications"
                onClick={close}
                className="block border-t border-in-border px-4 py-3 text-center text-[0.8rem] font-medium text-in-accent-text hover:bg-in-subtle"
              >
                <T>Voir toutes les notifications</T>
              </Link>
            </div>
          )}
        </div>

        {/* Profile */}
        <div ref={profileRef} className="relative">
          <button
            type="button"
            onClick={() => setOpen(open === "profile" ? null : "profile")}
            aria-expanded={open === "profile"}
            aria-haspopup="true"
            className="flex items-center gap-2.5 rounded-lg py-1 pr-2 pl-1 transition-colors hover:bg-in-subtle"
          >
            <Avatar name={coach.name} src={coach.avatar} size={34} presenceId={coach.id} />
            <span className="hidden text-left leading-tight sm:block">
              <span className="block text-[0.8rem] font-semibold">{coach.name}</span>
              <span className="block text-[0.7rem] text-in-muted"><T>Connecté</T></span>
            </span>
            <IconChevronDown className="hidden h-4 w-4 text-in-faint sm:block" />
          </button>

          {open === "profile" && (
            <div className="absolute right-0 mt-2 w-64 overflow-hidden rounded-xl border border-in-border bg-in-surface shadow-[0_24px_60px_-24px_rgb(10_10_20/0.45)]">
              <div className="flex items-center gap-3 border-b border-in-border px-4 py-3.5">
                <Avatar name={coach.name} src={coach.avatar} size={38} presenceId={coach.id} />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{coach.name}</p>
                  <p className="truncate text-xs text-in-muted">{coach.email ?? coach.title}</p>
                </div>
              </div>
              <div className="p-1.5">
                <Link
                  href="/insights/parametres"
                  onClick={close}
                  className="flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-sm text-in-fg transition-colors hover:bg-in-subtle"
                >
                  <IconSettings className="h-4 w-4 text-in-muted" />
                  <T>Profil et paramètres</T>
                </Link>
                <form action={signOut}>
                  <button
                    type="submit"
                    className="flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-sm text-in-urgent transition-colors hover:bg-in-urgent-soft"
                  >
                    <IconLogout className="h-4 w-4" />
                    <T>Se déconnecter</T>
                  </button>
                </form>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
