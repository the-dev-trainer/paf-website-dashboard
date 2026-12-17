"use client";

import { T, useTr } from "@/components/insights/i18n";
import type { News } from "@/lib/insights/domain/news";
import { SIDEBAR_COOKIE, insightsRoot, savePref } from "@/lib/insights/prefs";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  IconActivity,
  IconCalendar,
  IconClients,
  IconClose,
  IconCollapse,
  IconEdit,
  IconExternal,
  IconGift,
  IconOverview,
  IconBell,
  IconBook,
  IconMail,
  IconSettings,
  IconUser,
  IconVideo,
  IconWallet,
} from "./icons";
import { useNews } from "./Presence";

/** `admin`: only shown to admins (the pages check it too). */
const NAV = [
  { href: "/insights", label: "Vue d’ensemble", icon: IconOverview, exact: true },
  { href: "/insights/clients", label: "Clients", icon: IconClients },
  { href: "/insights/messages", label: "Messages", icon: IconMail, admin: true },
  { href: "/insights/consultations", label: "Consultations", icon: IconCalendar, admin: true },
  { href: "/insights/inscriptions", label: "Inscriptions", icon: IconEdit, admin: true },
  { href: "/insights/budget", label: "Budget", icon: IconWallet, admin: true },
  { href: "/insights/parrainage", label: "Parrainage", icon: IconGift, admin: true },
  { href: "/insights/collaborateurs", label: "Collaborateurs", icon: IconUser, admin: true },
  { href: "/insights/programmes", label: "Programmes en ligne", icon: IconVideo, admin: true },
  { href: "/insights/ebooks", label: "Validation des E-books", icon: IconBook, admin: true },
  { href: "/insights/coachs", label: "Coachs", icon: IconClients, admin: true },
  { href: "/insights/connexions", label: "Connexions", icon: IconActivity, admin: true },
  { href: "/insights/notifications", label: "Notifications", icon: IconBell },
  { href: "/insights/parametres", label: "Paramètres", icon: IconSettings },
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

/** Hides labels when the desktop sidebar is collapsed. */
const label = "truncate group-data-[collapsed=true]/insights:lg:hidden";

export function Sidebar({
  unread,
  isAdmin,
  mobileOpen,
  onMobileClose,
}: {
  unread: number;
  isAdmin: boolean;
  mobileOpen: boolean;
  onMobileClose: () => void;
}) {
  const tr = useTr();
  const pathname = usePathname();
  const { counts } = useNews();
  const [, force] = useState(0);

  // Close the mobile drawer on navigation.
  useEffect(() => {
    onMobileClose();
  }, [pathname, onMobileClose]);

  const toggleCollapsed = () => {
    const root = insightsRoot();
    if (!root) return;
    const collapsed = root.getAttribute("data-collapsed") === "true";
    if (collapsed) root.removeAttribute("data-collapsed");
    else root.setAttribute("data-collapsed", "true");
    try {
      savePref(SIDEBAR_COOKIE, collapsed ? "expanded" : "collapsed");
    } catch {}
    force((n) => n + 1);
  };

  return (
    <>
      {/* Mobile backdrop */}
      <div
        aria-hidden="true"
        onClick={onMobileClose}
        className={`fixed inset-0 z-40 bg-black/40 transition-opacity duration-300 lg:hidden ${
          mobileOpen ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      />

      <aside
        id="insights-sidebar"
        aria-label={tr("Navigation du tableau de bord")}
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-in-side-border bg-in-side text-in-side-fg transition-[width,transform] duration-300 ease-out-soft group-data-[collapsed=true]/insights:lg:w-[4.5rem] lg:translate-x-0 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-16 items-center justify-between gap-2 px-4 group-data-[collapsed=true]/insights:lg:justify-center group-data-[collapsed=true]/insights:lg:px-0">
          <Link href="/insights" className="flex min-w-0 items-center gap-3 rounded-lg px-1.5 py-1">
            <span aria-hidden="true" className="block h-6 w-7 shrink-0 bg-current" style={MARK} />
            <span className={`text-[0.95rem] font-semibold tracking-tight ${label}`}>PAF Insights</span>
          </Link>
          <button
            type="button"
            onClick={onMobileClose}
            aria-label={tr("Fermer le menu")}
            className="rounded-md p-1.5 text-in-side-muted hover:text-in-side-fg lg:hidden"
          >
            <IconClose />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 pt-4">
          <p className={`mb-2 px-3 text-[0.68rem] font-medium tracking-[0.08em] text-in-side-muted uppercase ${label}`}>
            <T>Gestion</T>
          </p>
          <ul className="space-y-0.5">
            {NAV.filter((item) => isAdmin || !item.admin).map((item) => {
              const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
              const Icon = item.icon;
              const section = item.href.slice("/insights/".length);
              const waiting = section === "notifications" ? unread : (counts[section as keyof News["counts"]] ?? 0);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    title={tr(item.label)}
                    className={`relative flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors duration-200 group-data-[collapsed=true]/insights:lg:justify-center group-data-[collapsed=true]/insights:lg:px-0 ${
                      active
                        ? "bg-in-side-active text-in-side-active-fg"
                        : "text-in-side-muted hover:bg-in-side-hover hover:text-in-side-fg"
                    }`}
                  >
                    <Icon />
                    <span className={`flex-1 ${label}`}><T>{item.label}</T></span>
                    {waiting > 0 && (
                      <span
                        className="flex h-5 min-w-5 items-center justify-center rounded-full bg-in-side-fg px-1.5 text-[0.68rem] font-semibold text-in-side tabular-nums group-data-[collapsed=true]/insights:lg:absolute group-data-[collapsed=true]/insights:lg:top-1 group-data-[collapsed=true]/insights:lg:right-1.5 group-data-[collapsed=true]/insights:lg:h-4 group-data-[collapsed=true]/insights:lg:min-w-4 group-data-[collapsed=true]/insights:lg:px-1 group-data-[collapsed=true]/insights:lg:text-[0.6rem]"
                        aria-label={tr(section === "notifications" ? `${waiting} non lues` : `${waiting} à voir`)}
                      >
                        {waiting > 99 ? "99+" : waiting}
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="space-y-0.5 border-t border-in-side-border p-3">
          <Link
            href="/"
            title={tr("Retour au site")}
            className="flex h-10 items-center gap-3 rounded-lg px-3 text-sm text-in-side-muted transition-colors hover:bg-in-side-hover hover:text-in-side-fg group-data-[collapsed=true]/insights:lg:justify-center group-data-[collapsed=true]/insights:lg:px-0"
          >
            <IconExternal />
            <span className={label}><T>Retour au site</T></span>
          </Link>
          <button
            type="button"
            onClick={toggleCollapsed}
            title={tr("Réduire ou agrandir le menu")}
            className="hidden h-10 w-full items-center gap-3 rounded-lg px-3 text-sm text-in-side-muted transition-colors hover:bg-in-side-hover hover:text-in-side-fg group-data-[collapsed=true]/insights:lg:justify-center group-data-[collapsed=true]/insights:lg:px-0 lg:flex"
          >
            <IconCollapse className="h-[18px] w-[18px] transition-transform group-data-[collapsed=true]/insights:rotate-180" />
            <span className={label}><T>Réduire le menu</T></span>
          </button>
        </div>
      </aside>
    </>
  );
}
