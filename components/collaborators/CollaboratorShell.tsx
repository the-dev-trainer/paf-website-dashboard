"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { collaboratorSignOut } from "@/app/(insights)/espace-collaborateur/actions";
import { IconClients, IconClose, IconExternal, IconGift, IconLogout, IconMenu, IconSettings, IconUser, IconWallet } from "@/components/insights/icons";
import { Toaster } from "@/components/insights/Toaster";
import { Avatar } from "@/components/insights/ui";
import { MARK } from "@/components/programmes/member/mark";
import type { CollaboratorStatus } from "@/lib/collaborators/model";
import type { ThemeId } from "@/lib/insights/prefs";

const HOME = "/espace-collaborateur";
const NAV = [
  { href: HOME, label: "Mon code promo", icon: IconGift },
  { href: `${HOME}/clients`, label: "Mes clients", icon: IconClients },
  { href: `${HOME}/gains`, label: "Mes gains", icon: IconWallet },
  { href: `${HOME}/profil`, label: "Mon profil", icon: IconUser },
  { href: `${HOME}/parametres`, label: "Paramètres", icon: IconSettings },
];

const sideLink = "flex h-10 w-full items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors duration-200";
const sideIdle = "text-in-side-muted hover:bg-in-side-hover hover:text-in-side-fg";
const STATUS: Record<CollaboratorStatus, string> = { pending: "En attente de validation", active: "Collaborateur", blocked: "Code désactivé" };

/** Around every page of the collaborator space. Always in French. */
export function CollaboratorShell({ name, status, theme, children }: { name: string; status: CollaboratorStatus; theme: ThemeId; children: React.ReactNode }) {
  const pathname = usePathname();
  const [menu, setMenu] = useState(false);

  useEffect(() => {
    if (!menu) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenu(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [menu]);

  return (
    <div data-insights-root data-theme={theme === "purple" ? undefined : theme} className="insights group/insights min-h-svh bg-in-bg text-in-fg">
      <Toaster>
        <div
          aria-hidden="true"
          onClick={() => setMenu(false)}
          className={`fixed inset-0 z-40 bg-black/40 transition-opacity duration-300 lg:hidden ${menu ? "opacity-100" : "pointer-events-none opacity-0"}`}
        />
        <aside
          id="collaborator-sidebar"
          aria-label="Menu de l’espace collaborateur"
          className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-in-side-border bg-in-side text-in-side-fg transition-[transform,visibility] duration-300 ease-out-soft lg:visible lg:translate-x-0 ${
            menu ? "visible translate-x-0" : "invisible -translate-x-full"
          }`}
        >
          <div className="flex h-16 items-center justify-between gap-2 px-4">
            <Link href={HOME} onClick={() => setMenu(false)} className="flex min-w-0 items-center gap-3 rounded-lg px-1.5 py-1">
              <span aria-hidden="true" className="block h-6 w-7 shrink-0 bg-current" style={MARK} />
              <span className="truncate text-[0.95rem] font-semibold tracking-tight">Collaborateur</span>
            </Link>
            <button type="button" onClick={() => setMenu(false)} aria-label="Fermer le menu" className="rounded-md p-1.5 text-in-side-muted hover:text-in-side-fg lg:hidden">
              <IconClose />
            </button>
          </div>

          <Link href={`${HOME}/profil`} onClick={() => setMenu(false)} className="mx-3 mt-2 flex items-center gap-3 rounded-xl bg-in-side-hover px-3 py-3 transition-opacity hover:opacity-85">
            <Avatar name={name} size={38} />
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold">{name}</span>
              <span className="block truncate text-xs text-in-side-muted">{STATUS[status]}</span>
            </span>
          </Link>

          <nav className="flex-1 overflow-y-auto px-3 pt-4">
            <ul className="space-y-0.5">
              {NAV.map(({ href, label, icon: Icon }) => {
                const active = pathname === href;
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
            <form action={collaboratorSignOut}>
              <button type="submit" className={`${sideLink} ${sideIdle}`}>
                <IconLogout />
                Se déconnecter
              </button>
            </form>
          </div>
        </aside>

        <div className="min-h-svh lg:pl-64">
          <header className="sticky top-0 z-30 border-b border-in-border bg-in-bg/90 backdrop-blur-md lg:hidden">
            <div className="flex h-16 items-center gap-3 px-4 sm:px-6">
              <button
                type="button"
                onClick={() => setMenu(true)}
                aria-label="Ouvrir le menu"
                aria-controls="collaborator-sidebar"
                aria-expanded={menu}
                className="-ml-1 rounded-lg p-2 text-in-muted transition-colors hover:bg-in-subtle hover:text-in-fg"
              >
                <IconMenu />
              </button>
              <p className="min-w-0 flex-1 truncate text-[0.95rem] font-semibold">Espace collaborateur</p>
              <Avatar name={name} size={34} />
            </div>
          </header>
          <main id="contenu" className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 lg:px-8 lg:py-10">
            {children}
          </main>
        </div>
      </Toaster>
    </div>
  );
}
