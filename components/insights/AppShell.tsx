"use client";

import { useCallback, useEffect, useState } from "react";
import {
  SIDEBAR_COOKIE,
  THEME_COOKIE,
  insightsRoot,
  isThemeId,
  savePref,
  type InsightsPrefs,
} from "@/lib/insights/prefs";
import type { News } from "@/lib/insights/domain/news";
import type { PresenceMap } from "@/lib/insights/domain/presence";
import type { Messages } from "@/lib/insights/i18n/translate";
import { BirthdayPopup } from "./BirthdayPopup";
import { I18nProvider } from "./i18n";
import { PresenceProvider } from "./Presence";
import { Sidebar } from "./Sidebar";
import { Toaster } from "./Toaster";
import { Topbar, type TopbarCoach, type TopbarNotification } from "./Topbar";

export function AppShell({
  coach,
  dateLabel,
  notifications,
  unread,
  news,
  isAdmin,
  prefs,
  messages,
  presence,
  children,
}: {
  coach: TopbarCoach;
  /** Admins see the consultations and coaches pages. */
  isAdmin: boolean;
  dateLabel: string;
  notifications: TopbarNotification[];
  unread: number;
  /** Numbers of the sidebar, and birthdays to announce. */
  news: News;
  /** Saved theme and sidebar state, read from cookies on the server. */
  prefs: InsightsPrefs;
  /** The interface in the chosen language (null: French). */
  messages: Messages;
  /** Who is connected, as this coach may see it. */
  presence: PresenceMap | null;
  children: React.ReactNode;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const closeMobile = useCallback(() => setMobileOpen(false), []);

  // One-time move of choices saved by the previous version (localStorage) to cookies.
  useEffect(() => {
    if (
      document.cookie.includes(`${THEME_COOKIE}=`) ||
      document.cookie.includes(`${SIDEBAR_COOKIE}=`)
    )
      return;
    try {
      const theme = localStorage.getItem(THEME_COOKIE);
      const sidebar = localStorage.getItem(SIDEBAR_COOKIE);
      const root = insightsRoot();
      if (isThemeId(theme)) {
        savePref(THEME_COOKIE, theme);
        if (theme !== "purple") root?.setAttribute("data-theme", theme);
      }
      if (sidebar === "collapsed") {
        savePref(SIDEBAR_COOKIE, sidebar);
        root?.setAttribute("data-collapsed", "true");
      }
    } catch {}
  }, []);

  return (
    <div
      data-insights-root
      lang={prefs.locale}
      data-theme={prefs.theme === "purple" ? undefined : prefs.theme}
      data-collapsed={prefs.collapsed ? "true" : undefined}
      className="insights group/insights min-h-svh"
    >
      <I18nProvider locale={prefs.locale} messages={messages}>
        <PresenceProvider initial={presence} news={news}>
          <Toaster>
            <Sidebar
              unread={unread}
              isAdmin={isAdmin}
              mobileOpen={mobileOpen}
              onMobileClose={closeMobile}
            />
            <BirthdayPopup />
            <div className="min-h-svh transition-[padding] duration-300 ease-out-soft lg:pl-64 group-data-[collapsed=true]/insights:lg:pl-[4.5rem]">
              <Topbar
                coach={coach}
                dateLabel={dateLabel}
                notifications={notifications}
                unread={unread}
                onMenu={() => setMobileOpen(true)}
              />
              <main
                id="contenu"
                className="mx-auto w-full max-w-[84rem] px-4 py-6 sm:px-6 lg:px-8 lg:py-8"
              >
                {children}
              </main>
            </div>
          </Toaster>
        </PresenceProvider>
      </I18nProvider>
    </div>
  );
}
