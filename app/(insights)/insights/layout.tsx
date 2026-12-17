import { cookies } from "next/headers";
import { Suspense } from "react";
import { AppShell } from "@/components/insights/AppShell";
import type { TopbarNotification } from "@/components/insights/Topbar";
import { PageSkeleton, Skeleton } from "@/components/insights/ui";
import { registrationsToHandle } from "@/lib/finance/service";
import { requireCoach } from "@/lib/insights/auth/dal";
import { formatDateLong, formatRelative } from "@/lib/insights/domain/dates";
import { notificationMessage } from "@/lib/insights/services/notifications";
import { listNotifications } from "@/lib/insights/services/queries";
import { presenceFor } from "@/lib/insights/services/presence";
import { messagesFor } from "@/lib/insights/i18n/messages";
import { readPrefs } from "@/lib/insights/prefs";

// Private, per-request area: no static shell to validate.
export const instant = false;

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<ShellFallback />}>
      <Shell>{children}</Shell>
    </Suspense>
  );
}

async function Shell({ children }: { children: React.ReactNode }) {
  const coach = await requireCoach();
  const jar = await cookies();
  const prefs = readPrefs((name) => jar.get(name)?.value);
  const [all, presence, registrations] = await Promise.all([
    listNotifications(coach),
    presenceFor(coach),
    coach.isAdmin ? registrationsToHandle() : 0,
  ]);
  const unread = all.filter((n) => !n.readAt).length;
  const latest: TopbarNotification[] = [...all.filter((n) => !n.readAt), ...all.filter((n) => n.readAt)]
    .slice(0, 6)
    .map((n) => ({
      id: n.id,
      ...notificationMessage(n, n.clientName),
      when: formatRelative(n.createdAt),
      unread: !n.readAt,
      tone:
        n.kind === "pack_warning" || n.kind === "booking_cancelled"
          ? "warn"
          : n.kind === "pack_urgent" || n.kind === "low_rating"
            ? "urgent"
            : n.kind === "recap_to_sign"
              ? "warn"
              : "done",
    }));

  return (
    <AppShell
      coach={{ id: coach.id, name: coach.name, title: coach.title, email: coach.email, avatar: coach.avatar }}
      dateLabel={formatDateLong(new Date())}
      notifications={latest}
      unread={unread}
      registrations={registrations}
      isAdmin={coach.isAdmin}
      prefs={prefs}
      messages={messagesFor(prefs.locale)}
      // Loading this page is itself a sign of presence.
      presence={presence && { ...presence, [coach.id]: "online" }}
    >
      {children}
    </AppShell>
  );
}

function ShellFallback() {
  return (
    <div className="min-h-svh lg:pl-64">
      <div aria-hidden="true" className="fixed inset-y-0 left-0 hidden w-64 bg-in-side lg:block" />
      <div className="flex h-16 items-center border-b border-in-border px-8">
        <Skeleton className="h-4 w-40" />
      </div>
      <div className="mx-auto max-w-[84rem] px-4 py-8 sm:px-6 lg:px-8">
        <PageSkeleton />
      </div>
    </div>
  );
}
