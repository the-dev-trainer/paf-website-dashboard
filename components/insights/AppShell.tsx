"use client";

import { useCallback, useState } from "react";
import { Sidebar } from "./Sidebar";
import { Toaster } from "./Toaster";
import { Topbar, type TopbarCoach, type TopbarNotification } from "./Topbar";

export function AppShell({
  coach,
  dateLabel,
  notifications,
  unread,
  children,
}: {
  coach: TopbarCoach;
  dateLabel: string;
  notifications: TopbarNotification[];
  unread: number;
  children: React.ReactNode;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const closeMobile = useCallback(() => setMobileOpen(false), []);

  return (
    <Toaster>
      <Sidebar unread={unread} mobileOpen={mobileOpen} onMobileClose={closeMobile} />
      <div className="min-h-svh transition-[padding] duration-300 ease-out-soft lg:pl-64 group-data-[collapsed=true]/insights:lg:pl-[4.5rem]">
        <Topbar
          coach={coach}
          dateLabel={dateLabel}
          notifications={notifications}
          unread={unread}
          onMenu={() => setMobileOpen(true)}
        />
        <main id="contenu" className="mx-auto w-full max-w-[84rem] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </Toaster>
  );
}
