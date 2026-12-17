import { Labelled, T } from "@/components/insights/i18n";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { IconActivity, IconCalendar, IconGift, IconChevronRight, IconClients, IconPlus, IconSessions } from "@/components/insights/icons";
import { RatingBadge } from "@/components/insights/clients/SessionFeedback";
import { Avatar, ButtonLink, EmptyState, PackPill, PageHeader, PageSkeleton, Panel, Pill, ProgressBar } from "@/components/insights/ui";
import { requireCoach } from "@/lib/insights/auth/dal";
import { formatDayMonth, formatRelative, formatWeekday, todayISO } from "@/lib/insights/domain/dates";
import { SCORE_EVERY } from "@/lib/insights/domain/feedback";
import { boughtSessions, packLabel } from "@/lib/insights/domain/packs";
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
  feedback_signed: <IconSessions className="h-4 w-4" />,
  recap_signed: <IconActivity className="h-4 w-4" />,
  coach_updated: <IconClients className="h-4 w-4" />,
  birthday_gift: <IconGift className="h-4 w-4" />,
};

async function Overview() {
  const coach = await requireCoach();
  const { stats, watchlist, upcoming, activity, coachRatings, recapsToSign } = await getOverview(coach);
  const admin = coach.isAdmin;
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
    ...(admin
      ? [{ label: "Consultations à venir", value: stats.upcomingConsultations, hint: "planifiées", href: "/insights/consultations" }]
      : []),
  ];

  return (
    <>
      <PageHeader
        title={`Bonjour ${firstName}`}
        description="Voici l’état du centre aujourd’hui."
        actions={
          <>
            {admin && (
              <ButtonLink href="/insights/consultations?nouvelle=1" variant="secondary">
                <IconCalendar className="h-4 w-4" />
                <T>Planifier une consultation</T>
              </ButtonLink>
            )}
            {admin && (
              <ButtonLink href="/insights/consultations?commencer=1" variant="secondary">
                <IconPlus className="h-4 w-4" />
                <T>Commencer une consultation</T>
              </ButtonLink>
            )}
            <ButtonLink href="/insights/clients/nouveau">
              <IconPlus className="h-4 w-4" />
              <T>Nouveau client</T>
            </ButtonLink>
          </>
        }
      />

      {/* Key figures */}
      <Labelled as="section" label="Indicateurs clés" className={`grid grid-cols-2 overflow-hidden rounded-xl border border-in-border bg-in-border gap-px md:grid-cols-3 ${admin ? "xl:grid-cols-6" : "xl:grid-cols-5"}`}>
        {cells.map((c) => {
          const body = (
            <>
              <p className="text-[0.78rem] font-medium text-in-muted"><T>{c.label}</T></p>
              <p className={`mt-2 text-[1.9rem] leading-none font-semibold tracking-tight tabular-nums ${c.tone ?? ""}`}>{c.value}</p>
              <p className="mt-2 text-xs text-in-faint"><T>{c.hint}</T></p>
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
      </Labelled>

      {/* End-of-pack recaps the client signed, waiting for this coach */}
      {recapsToSign.length > 0 && (
        <Panel className="mt-6" title="Bilans de fin de pack à signer" action={<Pill tone="warn">{recapsToSign.length}</Pill>}>
          <ul className="divide-y divide-in-border">
            {recapsToSign.map(({ pack, client }) => (
              <li key={pack.id}>
                <Link
                  href={`/insights/clients/${client.id}#bilan-${pack.id}`}
                  className="flex items-center gap-3.5 px-5 py-3.5 transition-colors hover:bg-in-subtle"
                >
                  <Avatar name={fullName(client)} size={32} presenceId={client.id} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{fullName(client)}</span>
                    <span className="block truncate text-xs text-in-muted">
                      <T>{packLabel(boughtSessions(pack))} · signé par le client {pack.recapClientSignedAt ? formatRelative(pack.recapClientSignedAt) : ""}</T>
                    </span>
                  </span>
                  <span className="text-[0.8rem] font-medium text-in-accent-text"><T>Signer</T></span>
                  <IconChevronRight className="h-4 w-4 text-in-faint" />
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        {/* Watchlist */}
        <Panel
          className={admin ? "xl:col-span-2" : "xl:col-span-3"}
          title="Packs à surveiller"
          action={
            <Link href="/insights/clients?statut=alertes" className="text-[0.8rem] font-medium text-in-accent-text hover:underline">
              <T>Voir tous</T>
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
                      <Avatar name={fullName(client)} size={32} presenceId={client.id} />
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium">{fullName(client)}</span>
                        <span className="block truncate text-xs text-in-muted">
                          <T>{packLabel(boughtSessions(pack!))} · {c?.name}</T>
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

        {/* Upcoming consultations (admins only) */}
        {admin && (
          <Panel
            title="Prochaines consultations"
            action={
              <Link href="/insights/consultations" className="text-[0.8rem] font-medium text-in-accent-text hover:underline">
                <T>Agenda</T>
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
                      <span className="text-[0.62rem] font-medium text-in-muted uppercase"><T>{formatWeekday(c.date)}</T></span>
                      <span className="mt-1 text-base font-semibold tabular-nums">{c.date.slice(8, 10)}</span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{c.clientName}</span>
                      <span className="block truncate text-xs text-in-muted">
                        <T>{c.type} · {c.time.replace(":", "h")}</T>
                      </span>
                    </span>
                    {c.date === today && (
                      <span className="rounded-full bg-in-accent-soft px-2 py-0.5 text-[0.68rem] font-medium text-in-accent-text">
                        <T>Aujourd’hui</T>
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        )}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        {/* Activity */}
        <Panel className={coachRatings ? "xl:col-span-2" : "xl:col-span-3"} title="Activité récente">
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
                      <T>{a.message}</T>
                    </Link>
                  ) : (
                    <span className="min-w-0 flex-1 truncate text-sm"><T>{a.message}</T></span>
                  )}
                  <time dateTime={a.createdAt} className="shrink-0 text-xs text-in-faint">
                    <Labelled as="span" title={formatDayMonth(a.createdAt.slice(0, 10))}><T>{formatRelative(a.createdAt)}</T></Labelled>
                  </time>
                </li>
              ))}
            </ol>
          )}
        </Panel>

        {/* Clients' ratings of each coach (admins only) */}
        {coachRatings && (
          <Panel
            title="Score des coachs"
            action={
              <Link href="/insights/coachs#scores" className="text-[0.8rem] font-medium text-in-accent-text hover:underline">
                <T>Détail</T>
              </Link>
            }
          >
            <ul className="divide-y divide-in-border">
              {coachRatings.map(({ coach: c, scores, towardsNext, low, waiting }) => (
                <li key={c.id} className="flex items-center gap-3.5 px-5 py-3.5">
                  <Avatar name={c.name} size={32} presenceId={c.id} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{c.name}</span>
                    <span className="block truncate text-xs text-in-muted">
                      <T>{scores[0] ? `Score n° ${scores[0].number} · prochain : ` : "Premier score : "}
                      {towardsNext}/{SCORE_EVERY} avis
                      {waiting > 0 && ` · ${waiting} avis en attente`}</T>
                      {low > 0 && <span className="text-in-urgent"> <T>· {low} note{low > 1 ? "s" : ""} basse{low > 1 ? "s" : ""}</T></span>}
                    </span>
                  </span>
                  {scores[0] && <RatingBadge rating={scores[0].average} withLabel={false} />}
                </li>
              ))}
            </ul>
            <p className="border-t border-in-border px-5 py-2.5 text-[0.7rem] text-in-faint">
              <T>Moyenne des {SCORE_EVERY} derniers avis signés, recalculée tous les {SCORE_EVERY} avis · 1–5 pas satisfait · 6–8 correct · 9–10 très satisfait</T>
            </p>
          </Panel>
        )}
      </div>
    </>
  );
}
