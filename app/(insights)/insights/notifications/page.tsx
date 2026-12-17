import { Labelled, T } from "@/components/insights/i18n";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
  openNotificationAction,
} from "@/app/(insights)/insights/actions";
import { IconBell, IconCheck } from "@/components/insights/icons";
import { btn, EmptyState, PageHeader, PageSkeleton } from "@/components/insights/ui";
import { requireCoach } from "@/lib/insights/auth/dal";
import { formatRelative } from "@/lib/insights/domain/dates";
import { notificationMessage } from "@/lib/insights/services/notifications";
import { listNotifications } from "@/lib/insights/services/queries";
import type { NotificationKind } from "@/lib/insights/types";

export const metadata: Metadata = { title: "Notifications" };

const DOT: Record<NotificationKind, string> = {
  pack_warning: "bg-in-warn",
  pack_urgent: "bg-in-urgent",
  pack_completed: "bg-in-done",
  booking_cancelled: "bg-in-accent",
  low_rating: "bg-in-urgent",
  recap_to_sign: "bg-in-accent",
};

/** Alerts about how many sessions are left: the only ones where `remaining` counts sessions. */
const PACK_KINDS = new Set<NotificationKind>(["pack_warning", "pack_urgent", "pack_completed"]);

export default function NotificationsPage({ searchParams }: PageProps<"/insights/notifications">) {
  return (
    <Suspense fallback={<PageSkeleton rows={6} />}>
      <Notifications searchParams={searchParams} />
    </Suspense>
  );
}

async function Notifications({ searchParams }: { searchParams: PageProps<"/insights/notifications">["searchParams"] }) {
  const coach = await requireCoach();
  const sp = await searchParams;
  const onlyUnread = sp.vue === "non-lues";
  const all = await listNotifications(coach);
  const unread = all.filter((n) => !n.readAt).length;
  const list = onlyUnread ? all.filter((n) => !n.readAt) : all;

  return (
    <>
      <PageHeader
        title="Notifications"
        description="Alertes de fin de pack : 2 séances restantes, dernière séance et pack terminé."
        actions={
          unread > 0 ? (
            <form action={markAllNotificationsReadAction}>
              <button type="submit" className={btn("secondary")}>
                <IconCheck className="h-4 w-4" />
                <T>Tout marquer comme lu</T>
              </button>
            </form>
          ) : undefined
        }
      />

      <section className="overflow-hidden rounded-xl border border-in-border bg-in-surface">
        <Labelled as="nav" label="Filtrer les notifications" className="flex gap-1 border-b border-in-border p-3">
          {[
            { href: "/insights/notifications", label: "Toutes", n: all.length, active: !onlyUnread },
            { href: "/insights/notifications?vue=non-lues", label: "Non lues", n: unread, active: onlyUnread },
          ].map((t) => (
            <Link
              key={t.label}
              href={t.href}
              aria-current={t.active ? "page" : undefined}
              className={`flex h-8 items-center gap-2 rounded-lg px-3 text-[0.8rem] font-medium transition-colors ${
                t.active ? "bg-in-accent-soft text-in-accent-text" : "text-in-muted hover:bg-in-subtle hover:text-in-fg"
              }`}
            >
              <T>{t.label}</T>
              <span className={`text-xs tabular-nums ${t.active ? "" : "text-in-faint"}`}>{t.n}</span>
            </Link>
          ))}
        </Labelled>

        {list.length === 0 ? (
          <EmptyState
            icon={<IconBell />}
            title={onlyUnread ? "Tout est lu" : "Aucune notification"}
            text="Une alerte apparaît lorsqu’un client atteint 2 séances restantes, sa dernière séance ou la fin de son pack."
          />
        ) : (
          <ul className="divide-y divide-in-border">
            {list.map((n) => {
              const { title, body } = notificationMessage(n, n.clientName);
              return (
                <li key={n.id} className={`flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center ${n.readAt ? "" : "bg-in-subtle/60"}`}>
                  <div className="flex min-w-0 flex-1 gap-3.5">
                    <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.readAt ? "bg-in-border" : DOT[n.kind]}`} />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold">{title}</p>
                      <p className="mt-1 text-sm text-in-muted">{body}</p>
                      <p className="mt-1 text-xs text-in-faint">
                        <T>{formatRelative(n.createdAt)}
                        {PACK_KINDS.has(n.kind) &&
                          ` · ${n.remaining} séance${n.remaining > 1 ? "s" : ""} restante${n.remaining > 1 ? "s" : ""} sur ${n.total}`}
                        {n.readAt && " · lue"}</T>
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-1.5 pl-5.5 sm:pl-0">
                    {!n.readAt && (
                      <form action={markNotificationReadAction.bind(null, n.id)}>
                        <button type="submit" className={btn("ghost", "sm")}>
                          <T>Marquer comme lue</T>
                        </button>
                      </form>
                    )}
                    <form action={openNotificationAction.bind(null, n.id)}>
                      <button type="submit" className={btn("secondary", "sm")}>
                        <T>Voir la fiche</T>
                      </button>
                    </form>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}
