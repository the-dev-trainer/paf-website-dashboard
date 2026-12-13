import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { IconActivity, IconCalendar, IconChevronRight, IconClients, IconPlus, IconSessions } from "@/components/insights/icons";
import { Avatar, ButtonLink, EmptyState, PackPill, PageHeader, PageSkeleton, Panel, ProgressBar } from "@/components/insights/ui";
import { requireCoach } from "@/lib/insights/auth/dal";
import { formatDayMonth, formatRelative, formatWeekday, todayISO } from "@/lib/insights/domain/dates";
import { packLabel } from "@/lib/insights/domain/packs";
import { fullName, getOverview } from "@/lib/insights/services/queries";
import type { ActivityType } from "@/lib/insights/types";

export const metadata: Metadata = { title: "Vue d’ensemble" };

export default function OverviewPage() {
  return (
    <Suspense fallback={<PageSkeleton rows={8} />}>
      <Overview />
    </Suspense>
  );
}

const ACTIVITY_ICON: Record<ActivityType, React.ReactNode> = {
  session_recorded: <IconSessions className="h-4 w-4" />,
  session_voided: <IconSessions className="h-4 w-4" />,
  client_created: <IconClients className="h-4 w-4" />,
  client_updated: <IconClients className="h-4 w-4" />,
  pack_created: <IconActivity className="h-4 w-4" />,
  pack_updated: <IconActivity className="h-4 w-4" />,
  consultation_created: <IconCalendar className="h-4 w-4" />,
  consultation_updated: <IconCalendar className="h-4 w-4" />,
  booking_created: <IconCalendar className="h-4 w-4" />,
  booking_cancelled: <IconCalendar className="h-4 w-4" />,
  client_access_updated: <IconClients className="h-4 w-4" />,
};

async function Overview() {
  const coach = await requireCoach();
  const { stats, watchlist, upcoming, activity } = await getOverview();
  const today = todayISO();
  const firstName = coach.name.replace(/^Coach\s+/i, "");

  const cells = [
    { label: "Clients actifs", value: stats.activeClients, hint: `sur ${stats.totalClients} clients`, href: "/insights/clients?statut=actifs" },
    { label: "Packs en cours", value: stats.activePacks, hint: "avec des séances restantes", href: "/insights/clients?statut=actifs" },
    { label: "Séances aujourd’hui", value: stats.sessionsToday, hint: "effectuées et enregistrées" },
    { label: "Séances restantes", value: stats.remainingSessions, hint: "tous packs en cours confondus" },
    {
      label: "Packs bientôt terminés",
      value: stats.endingSoon,
      hint: stats.packsCompleted ? `et ${stats.packsCompleted} terminé${stats.packsCompleted > 1 ? "s" : ""}` : "1 ou 2 séances restantes",
      href: "/insights/clients?statut=alertes",
      tone: stats.endingSoon > 0 ? "text-in-warn" : "",
    },
    { label: "Consultations à venir", value: stats.upcomingConsultations, hint: "planifiées", href: "/insights/consultations" },
  ];

  return (
    <>
      <PageHeader
        title={`Bonjour ${firstName}`}
        description="Voici l’état du centre aujourd’hui."
        actions={
          <>
            <ButtonLink href="/insights/consultations?nouvelle=1" variant="secondary">
              <IconCalendar className="h-4 w-4" />
              Planifier une consultation
            </ButtonLink>
            <ButtonLink href="/insights/clients/nouveau">
              <IconPlus className="h-4 w-4" />
              Nouveau client
            </ButtonLink>
          </>
        }
      />

      {/* Key figures */}
      <section aria-label="Indicateurs clés" className="grid grid-cols-2 overflow-hidden rounded-xl border border-in-border bg-in-border gap-px md:grid-cols-3 xl:grid-cols-6">
        {cells.map((c) => {
          const body = (
            <>
              <p className="text-[0.78rem] font-medium text-in-muted">{c.label}</p>
              <p className={`mt-2 text-[1.9rem] leading-none font-semibold tracking-tight tabular-nums ${c.tone ?? ""}`}>{c.value}</p>
              <p className="mt-2 text-xs text-in-faint">{c.hint}</p>
            </>
          );
          return c.href ? (
            <Link key={c.label} href={c.href} className="bg-in-surface p-5 transition-colors hover:bg-in-subtle">
              {body}
            </Link>
          ) : (
            <div key={c.label} className="bg-in-surface p-5">
              {body}
            </div>
          );
        })}
      </section>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        {/* Watchlist */}
        <Panel
          className="xl:col-span-2"
          title="Packs à surveiller"
          action={
            <Link href="/insights/clients?statut=alertes" className="text-[0.8rem] font-medium text-in-accent-text hover:underline">
              Voir tous
            </Link>
          }
        >
          {watchlist.length === 0 ? (
            <EmptyState title="Aucun pack à surveiller" text="Tous les clients actifs ont au moins 3 séances restantes." />
          ) : (
            <ul className="divide-y divide-in-border">
              {watchlist.slice(0, 6).map(({ client, progress, pack, coach: c }) => (
                <li key={client.id}>
                  <Link
                    href={`/insights/clients/${client.id}`}
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-5 py-3.5 transition-colors hover:bg-in-subtle sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto_auto]"
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <Avatar name={fullName(client)} size={32} />
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium">{fullName(client)}</span>
                        <span className="block truncate text-xs text-in-muted">
                          {packLabel(pack!.totalSessions)} · {c?.name}
                        </span>
                      </span>
                    </span>
                    <span className="col-span-2 flex items-center gap-3 sm:col-span-1">
                      <ProgressBar progress={progress!} size="sm" />
                      <span className="text-xs text-in-muted tabular-nums">
                        {progress!.completed}/{progress!.total}
                      </span>
                    </span>
                    <span className="row-start-1 sm:row-start-auto">
                      <PackPill level={progress!.level} />
                    </span>
                    <IconChevronRight className="hidden h-4 w-4 text-in-faint sm:block" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        {/* Upcoming consultations */}
        <Panel
          title="Prochaines consultations"
          action={
            <Link href="/insights/consultations" className="text-[0.8rem] font-medium text-in-accent-text hover:underline">
              Agenda
            </Link>
          }
        >
          {upcoming.length === 0 ? (
            <EmptyState title="Aucune consultation planifiée" />
          ) : (
            <ul className="divide-y divide-in-border">
              {upcoming.map((c) => (
                <li key={c.id} className="flex items-center gap-4 px-5 py-3.5">
                  <span className="flex w-11 shrink-0 flex-col items-center rounded-lg border border-in-border py-1.5 leading-none">
                    <span className="text-[0.62rem] font-medium text-in-muted uppercase">{formatWeekday(c.date)}</span>
                    <span className="mt-1 text-base font-semibold tabular-nums">{c.date.slice(8, 10)}</span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{c.clientName}</span>
                    <span className="block truncate text-xs text-in-muted">
                      {c.type} · {c.time.replace(":", "h")}
                    </span>
                  </span>
                  {c.date === today && (
                    <span className="rounded-full bg-in-accent-soft px-2 py-0.5 text-[0.68rem] font-medium text-in-accent-text">
                      Aujourd’hui
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      {/* Activity */}
      <Panel className="mt-6" title="Activité récente">
        {activity.length === 0 ? (
          <EmptyState title="Aucune activité pour l’instant" />
        ) : (
          <ol className="divide-y divide-in-border">
            {activity.map((a) => (
              <li key={a.id} className="flex items-center gap-3.5 px-5 py-3">
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                    a.type === "session_voided" ? "bg-in-warn-soft text-in-warn" : "bg-in-subtle text-in-muted"
                  }`}
                >
                  {ACTIVITY_ICON[a.type]}
                </span>
                {a.clientId ? (
                  <Link href={`/insights/clients/${a.clientId}`} className="min-w-0 flex-1 truncate text-sm hover:underline">
                    {a.message}
                  </Link>
                ) : (
                  <span className="min-w-0 flex-1 truncate text-sm">{a.message}</span>
                )}
                <time dateTime={a.createdAt} className="shrink-0 text-xs text-in-faint" title={formatDayMonth(a.createdAt.slice(0, 10))}>
                  {formatRelative(a.createdAt)}
                </time>
              </li>
            ))}
          </ol>
        )}
      </Panel>
    </>
  );
}
