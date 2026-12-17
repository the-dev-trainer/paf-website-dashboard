"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { clientSignOut } from "@/app/(insights)/espace-client/actions";
import {
  IconAlert,
  IconBell,
  IconClose,
  IconExternal,
  IconGift,
  IconLogout,
  IconMail,
  IconMenu,
  IconOverview,
  IconSessions,
  IconSettings,
  IconUser,
} from "@/components/insights/icons";
import { ClientPresence, PresenceText } from "@/components/insights/Presence";
import { Toaster } from "@/components/insights/Toaster";
import { Avatar } from "@/components/insights/ui";
import { useDismiss } from "@/components/insights/useDismiss";
import type { ThemeId } from "@/lib/insights/prefs";

const HOME = "/espace-client";
const FEEDBACK = `${HOME}/avis`;
const MESSAGES = `${HOME}/messages`;
const NAV = [
  { href: HOME, label: "Mon espace", icon: IconOverview },
  { href: FEEDBACK, label: "Mes avis", icon: IconSessions },
  { href: MESSAGES, label: "Messages", icon: IconMail },
  { href: `${HOME}/parrainage`, label: "Mon parrainage", icon: IconGift },
  { href: `${HOME}/profil`, label: "Mon profil", icon: IconUser },
  { href: `${HOME}/parametres`, label: "Paramètres", icon: IconSettings },
];

const MARK = {
  maskImage: "url(/images/logo/paf-mark.png)",
  WebkitMaskImage: "url(/images/logo/paf-mark.png)",
  maskSize: "contain",
  WebkitMaskSize: "contain",
  maskRepeat: "no-repeat",
  WebkitMaskRepeat: "no-repeat",
  maskPosition: "center",
  WebkitMaskPosition: "center",
} as React.CSSProperties;

const sideLink = "flex h-10 w-full items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors duration-200";
const sideIdle = "text-in-side-muted hover:bg-in-side-hover hover:text-in-side-fg";

const feedbackWaiting = (n: number) =>
  n === 1 ? "Donnez votre avis sur votre dernière séance" : `${n} séances attendent votre avis`;

/** Around every page of the client space: menu, notifications, the client's own status. Always in French. */
export function ClientShell({
  client,
  theme,
  toGive,
  unread,
  referral,
  children,
}: {
  client: { id: string; name: string };
  theme: ThemeId;
  /** Sessions that wait for the client's feedback. */
  toGive: number;
  /** Messages from the admins not read yet. */
  unread: number;
  /** The client has a code to share. */
  referral: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [menu, setMenu] = useState(false);
  const [bell, setBell] = useState(false);
  const bellRef = useRef<HTMLDivElement>(null);
  useDismiss(bellRef, bell, useCallback(() => setBell(false), []));

  useEffect(() => {
    if (!menu) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenu(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [menu]);

  const count: Record<string, number> = { [FEEDBACK]: toGive, [MESSAGES]: unread };
  const nav = NAV.filter((n) => referral || n.icon !== IconGift);
  const notices = [
    ...(toGive > 0 ? [{ href: FEEDBACK, title: "Avis à donner", body: `${feedbackWaiting(toGive)}.` }] : []),
    ...(unread > 0
      ? [{ href: MESSAGES, title: "Nouveau message", body: unread === 1 ? "Vous avez 1 message non lu." : `Vous avez ${unread} messages non lus.` }]
      : []),
  ];

  return (
    <div data-insights-root data-theme={theme === "purple" ? undefined : theme} className="insights group/insights min-h-svh bg-in-bg text-in-fg">
      <Toaster>
        <ClientPresence id={client.id} toGive={toGive} unread={unread}>
          <div
            aria-hidden="true"
            onClick={() => setMenu(false)}
            className={`fixed inset-0 z-40 bg-black/40 transition-opacity duration-300 lg:hidden ${menu ? "opacity-100" : "pointer-events-none opacity-0"}`}
          />
          <aside
            id="client-sidebar"
            aria-label="Menu de l’espace client"
            className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-in-side-border bg-in-side text-in-side-fg transition-[transform,visibility] duration-300 ease-out-soft lg:visible lg:translate-x-0 ${
              menu ? "visible translate-x-0" : "invisible -translate-x-full"
            }`}
          >
            <div className="flex h-16 items-center justify-between gap-2 px-4">
              <Link href={HOME} onClick={() => setMenu(false)} className="flex min-w-0 items-center gap-3 rounded-lg px-1.5 py-1">
                <span aria-hidden="true" className="block h-6 w-7 shrink-0 bg-current" style={MARK} />
                <span className="text-[0.95rem] font-semibold tracking-tight">Espace client</span>
              </Link>
              <button type="button" onClick={() => setMenu(false)} aria-label="Fermer le menu" className="rounded-md p-1.5 text-in-side-muted hover:text-in-side-fg lg:hidden">
                <IconClose />
              </button>
            </div>

            <Link
              href={`${HOME}/profil`}
              onClick={() => setMenu(false)}
              className="mx-3 mt-2 flex items-center gap-3 rounded-xl bg-in-side-hover px-3 py-3 transition-opacity hover:opacity-85"
            >
              <Avatar name={client.name} size={38} presenceId={client.id} />
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold">{client.name}</span>
                <span className="block text-xs text-in-side-muted">
                  <PresenceText id={client.id} lastSeen={null} page={null} short />
                </span>
              </span>
            </Link>

            <nav className="flex-1 overflow-y-auto px-3 pt-4">
              <ul className="space-y-0.5">
                {nav.map(({ href, label, icon: Icon }) => {
                  const active = pathname === href;
                  const n = count[href] ?? 0;
                  return (
                    <li key={href}>
                      <Link
                        href={href}
                        onClick={() => setMenu(false)}
                        aria-current={active ? "page" : undefined}
                        className={`${sideLink} ${active ? "bg-in-side-active text-in-side-active-fg" : sideIdle}`}
                      >
                        <Icon />
                        <span className="flex-1 truncate">{label}</span>
                        {n > 0 && (
                          <span
                            aria-label={href === FEEDBACK ? `${n} à donner` : `${n} non lus`}
                            className="flex h-5 min-w-5 items-center justify-center rounded-full bg-in-side-fg px-1.5 text-[0.68rem] font-semibold text-in-side tabular-nums"
                          >
                            {n > 99 ? "99+" : n}
                          </span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </nav>

            <div className="space-y-0.5 border-t border-in-side-border p-3">
              <Link href="/" className={`${sideLink} ${sideIdle}`}>
                <IconExternal />
                Retour au site
              </Link>
              <form action={clientSignOut}>
                <button type="submit" className={`${sideLink} ${sideIdle}`}>
                  <IconLogout />
                  Se déconnecter
                </button>
              </form>
            </div>
          </aside>

          <div className="min-h-svh lg:pl-64">
            <header className="sticky top-0 z-30 border-b border-in-border bg-in-bg/90 backdrop-blur-md">
              <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:px-8">
                <button
                  type="button"
                  onClick={() => setMenu(true)}
                  aria-label="Ouvrir le menu"
                  aria-controls="client-sidebar"
                  aria-expanded={menu}
                  className="-ml-1 rounded-lg p-2 text-in-muted transition-colors hover:bg-in-subtle hover:text-in-fg lg:hidden"
                >
                  <IconMenu />
                </button>
                <p className="min-w-0 flex-1 truncate text-[0.95rem] font-semibold">{NAV.find((n) => n.href === pathname)?.label ?? "Mon espace"}</p>
                <div ref={bellRef} className="relative">
                  <button
                    type="button"
                    onClick={() => setBell(!bell)}
                    aria-expanded={bell}
                    aria-haspopup="true"
                    aria-label={toGive + unread > 0 ? `Notifications, ${toGive + unread} à voir` : "Notifications"}
                    className="relative flex h-10 w-10 items-center justify-center rounded-lg text-in-muted transition-colors hover:bg-in-subtle hover:text-in-fg"
                  >
                    <IconBell className="h-5 w-5" />
                    {toGive + unread > 0 && (
                      <span className="absolute top-1.5 right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-in-urgent px-1 text-[0.6rem] font-semibold text-white tabular-nums ring-2 ring-in-bg">
                        {toGive + unread > 9 ? "9+" : toGive + unread}
                      </span>
                    )}
                  </button>
                  {bell && (
                    <div className="absolute right-0 mt-2 w-[min(20rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-in-border bg-in-surface shadow-[0_24px_60px_-24px_rgb(10_10_20/0.45)]">
                      <p className="border-b border-in-border px-4 py-3 text-sm font-semibold">Notifications</p>
                      {notices.length === 0 ? (
                        <p className="px-4 py-8 text-center text-sm text-in-muted">Vous êtes à jour.</p>
                      ) : (
                        <ul className="divide-y divide-in-border">
                          {notices.map((n) => (
                            <li key={n.href}>
                              <Link href={n.href} onClick={() => setBell(false)} className="block px-4 py-3 transition-colors hover:bg-in-subtle">
                                <span className="block text-[0.8rem] font-semibold">{n.title}</span>
                                <span className="mt-0.5 block text-[0.8rem] leading-snug text-in-muted">{n.body}</span>
                              </Link>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </div>
                <Link href={`${HOME}/profil`} aria-label="Mon profil" className="rounded-full">
                  <Avatar name={client.name} size={34} presenceId={client.id} />
                </Link>
              </div>
            </header>

            <main id="contenu" className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
              {toGive > 0 && pathname !== FEEDBACK && (
                <div
                  role="alert"
                  className={`mb-6 flex flex-wrap items-center gap-3 rounded-xl p-4 ${toGive > 1 ? "bg-in-urgent-soft text-in-urgent" : "bg-in-warn-soft text-in-warn"}`}
                >
                  <IconAlert className="h-5 w-5 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold">{feedbackWaiting(toGive)}</p>
                    <p className="mt-0.5 text-[0.85rem] text-in-fg/75">
                      {toGive > 1 ? "Les administrateurs sont prévenus après 2 séances de suite sans avis." : "Votre note et vos réponses nous aident à adapter votre suivi."}
                    </p>
                  </div>
                  <Link href={FEEDBACK} className="inline-flex h-9 items-center rounded-lg bg-in-accent px-4 text-sm font-medium text-in-accent-fg">
                    Donner mon avis
                  </Link>
                </div>
              )}
              {children}
            </main>
          </div>
        </ClientPresence>
      </Toaster>
    </div>
  );
}
