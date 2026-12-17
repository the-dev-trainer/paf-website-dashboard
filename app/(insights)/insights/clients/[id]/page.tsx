import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { renewPackAction } from "@/app/(insights)/insights/actions";
import { ClientAccess } from "@/components/insights/clients/ClientAccess";
import { CheckingButton } from "@/components/insights/clients/CheckingButton";
import { PlannedSessions } from "@/components/insights/clients/PlannedSessions";
import { RenewPack } from "@/components/insights/clients/RenewPack";
import type { TrainingSession } from "@/lib/insights/types";
import { SessionHistory, type SessionView } from "@/components/insights/clients/SessionHistory";
import { RatingBadge } from "@/components/insights/clients/SessionFeedback";
import { SessionRecorder } from "@/components/insights/clients/SessionRecorder";
import { FlashToast } from "@/components/insights/FlashToast";
import { IconAlert, IconCheck, IconEdit, IconMail, IconPhone } from "@/components/insights/icons";
import { Avatar, ButtonLink, PackPill, PageHeader, PageSkeleton, Panel, Pill, ProgressBar } from "@/components/insights/ui";
import { PackRecap } from "@/components/insights/clients/PackRecap";
import { canSeeClient, canSeeConsultations, canSeeFeedback } from "@/lib/insights/auth/access";
import { requireCoach } from "@/lib/insights/auth/dal";
import { checkingOverview } from "@/lib/insights/services/checkings";
import { canSignAsCoach } from "@/lib/insights/services/recaps";
import { formatDate, formatRelative, todayISO } from "@/lib/insights/domain/dates";
import { packLabel } from "@/lib/insights/domain/packs";
import { fullName, getClientDetail, visibleActivity } from "@/lib/insights/services/queries";

export const metadata: Metadata = { title: "Fiche client" };

const FLASH = { cree: "Client créé.", modifie: "Modifications enregistrées." };

export default function ClientPage({ params }: PageProps<"/insights/clients/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton rows={7} />}>
      <ClientProfile params={params} />
    </Suspense>
  );
}

async function ClientProfile({ params }: { params: Promise<{ id: string }> }) {
  const viewer = await requireCoach();
  const { id } = await params;
  const detail = await getClientDetail(id);
  // Other coaches' clients do not exist for a non-admin coach.
  if (!detail || !canSeeClient(viewer, detail.client)) notFound();
  const showFeedback = canSeeFeedback(viewer);
  const {
    client,
    coach,
    pack,
    progress,
    expired,
    history,
    activity: allActivity,
    recordedToday,
    archivedPacks,
    lastSessionOn,
    upcomingBookings,
    cancellations,
    access,
    ratings,
    recaps,
    coaches,
    memberSince,
  } = detail;
  // Consultations, checkings included, are for admins only.
  const checkings = canSeeConsultations(viewer) ? await checkingOverview(client.id, memberSince) : null;
  const activity = visibleActivity(viewer, allActivity);
  const coachName = (coachId: string | null) =>
    coaches.find((c) => c.id === (coachId ?? client.coachId))?.name ?? "coach";
  const name = fullName(client);
  const today = todayISO();
  const renew = renewPackAction.bind(null, client.id);

  return (
    <>
      <FlashToast messages={FLASH} />
      <PageHeader
        back={{ href: "/insights/clients", label: "Clients" }}
        title={
          <span className="flex items-center gap-3 p-0.5">
            <Avatar name={name} size={40} presenceId={client.id} />
            <span className="truncate">{name}</span>
          </span>
        }
        description={
          <span className="flex flex-wrap items-center gap-2">
            {client.status === "active" ? <Pill tone="ok">Client actif</Pill> : <Pill tone="neutral">Client inactif</Pill>}
            <span>Suivi par {coach?.name ?? "aucun coach"}</span>
          </span>
        }
        actions={
          <>
            <ButtonLink href={`/insights/clients/${client.id}/modifier`} variant="secondary">
              <IconEdit className="h-4 w-4" />
              Modifier la fiche
            </ButtonLink>
            {checkings && client.status === "active" && (
              <CheckingButton clientId={client.id} inProgress={checkings.inProgress} due={checkings.due} />
            )}
          </>
        }
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-6">
          {/* Current pack */}
          {pack && progress ? (
            <section className="rounded-xl border border-in-border bg-in-surface">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-in-border px-5 py-3.5">
                <div className="flex items-center gap-3">
                  <h2 className="text-sm font-semibold">{packLabel(pack.totalSessions)}</h2>
                  <PackPill level={progress.level} />
                  {expired && <Pill tone="urgent">Expiré</Pill>}
                </div>
                <p className="text-xs text-in-muted">
                  Depuis le {formatDate(pack.startDate)}
                  {pack.expiresAt && ` · expire le ${formatDate(pack.expiresAt)}`}
                </p>
              </div>

              <div className="p-5 sm:p-6">
                <div className="flex flex-wrap items-end justify-between gap-6">
                  <div>
                    <p className="text-xs font-medium text-in-muted">Séances effectuées</p>
                    <p className="mt-1.5 text-[2.75rem] leading-none font-semibold tracking-tight tabular-nums">
                      {progress.completed}
                      <span className="text-[1.4rem] font-medium text-in-faint">/{progress.total}</span>
                    </p>
                  </div>
                  <dl className="flex gap-8 text-right">
                    <div>
                      <dt className="text-xs text-in-muted">Restantes</dt>
                      <dd
                        className={`mt-1 text-2xl font-semibold tabular-nums ${
                          progress.level === "urgent" ? "text-in-urgent" : progress.level === "warning" ? "text-in-warn" : ""
                        }`}
                      >
                        {progress.remaining}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-in-muted">Dernière séance</dt>
                      <dd className="mt-1.5 text-sm font-medium">{lastSessionOn ? formatDate(lastSessionOn) : "Aucune"}</dd>
                    </div>
                  </dl>
                </div>

                <div className="mt-5">
                  <ProgressBar progress={progress} size="lg" />
                </div>

                {progress.remaining === 0 ? (
                  <div className="mt-6 flex flex-col gap-4 rounded-lg bg-in-done-soft p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex gap-3">
                      <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-in-done text-in-surface">
                        <IconCheck className="h-3.5 w-3.5" />
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-in-done">Pack terminé</p>
                        <p className="mt-0.5 text-[0.8rem] text-in-muted">
                          Les {progress.total} séances ont été effectuées. Renouvelez le pack pour continuer le suivi.
                        </p>
                      </div>
                    </div>
                    <RenewPack action={renew} today={today} />
                  </div>
                ) : (
                  <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    {progress.level !== "normal" ? (
                      <p className={`flex items-center gap-2 text-[0.8rem] ${progress.level === "urgent" ? "text-in-urgent" : "text-in-warn"}`}>
                        <IconAlert className="h-4 w-4" />
                        {progress.remaining === 1 ? "Dernière séance du pack." : `Plus que ${progress.remaining} séances.`} Pensez au renouvellement.
                      </p>
                    ) : (
                      <p className="text-[0.8rem] text-in-muted">Chaque séance est enregistrée après confirmation.</p>
                    )}
                    <SessionRecorder
                      clientId={client.id}
                      clientName={name}
                      packId={pack.id}
                      completed={progress.completed}
                      total={progress.total}
                      startDate={pack.startDate}
                      recordedToday={!!recordedToday}
                    />
                  </div>
                )}
              </div>
            </section>
          ) : (
            <Panel title="Pack de séances">
              <div className="flex flex-col items-start gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-in-muted">Ce client n’a pas de pack en cours.</p>
                <RenewPack action={renew} today={today} />
              </div>
            </Panel>
          )}

          {pack && (
            <PlannedSessions
              clientId={client.id}
              bookings={upcomingBookings.map((b) => ({ id: b.id, date: b.date, time: b.time }))}
              cancellations={cancellations}
              canSchedule={!!progress && upcomingBookings.length < progress.remaining}
              today={today}
            />
          )}

          <Panel
            title="Historique des séances"
            action={(() => {
              const n = history.filter((s) => s.status === "completed").length;
              return (
                <span className="text-xs text-in-muted">
                  {n === 0 ? "Aucune séance comptée" : `${n} séance${n > 1 ? "s" : ""} comptée${n > 1 ? "s" : ""}`}
                </span>
              );
            })()}
          >
            <SessionHistory
              sessions={history.map((s) => sessionView(s, showFeedback))}
              total={pack?.totalSessions ?? 0}
              clientHasAccess={access.active}
              showFeedback={showFeedback}
            />
          </Panel>

          {recaps.length > 0 && (
            <Panel title="Bilans de fin de pack">
              <ul className="divide-y divide-in-border">
                {recaps.map((r, i) => {
                  const body = (
                    <PackRecap
                      recap={r}
                      coachName={coachName(r.coachId)}
                      audience="coach"
                      signAs={r.status === "coach" && canSignAsCoach(viewer, r) ? "coach" : null}
                    />
                  );
                  return (
                    <li key={r.packId} id={`bilan-${r.packId}`} className="scroll-mt-24 px-5 py-5">
                      {/* Finished recaps fold away, except the latest. */}
                      {r.status === "done" && i > 0 ? (
                        <details>
                          <summary className="cursor-pointer text-sm font-medium select-none">
                            {r.label} · bilan signé {r.coachSignedAt ? `le ${formatDate(r.coachSignedAt.slice(0, 10))}` : ""}
                          </summary>
                          <div className="mt-4">{body}</div>
                        </details>
                      ) : (
                        body
                      )}
                    </li>
                  );
                })}
              </ul>
            </Panel>
          )}

          {archivedPacks.length > 0 && (
            <Panel title="Packs précédents">
              <ul className="divide-y divide-in-border">
                {archivedPacks.map(({ pack: p, progress: pr }) => (
                  <li key={p.id} className="flex items-center justify-between gap-4 px-5 py-3 text-sm">
                    <span>
                      <span className="font-medium">{packLabel(p.totalSessions)}</span>
                      <span className="ml-2 text-xs text-in-muted">depuis le {formatDate(p.startDate)}</span>
                    </span>
                    <span className="text-xs text-in-muted tabular-nums">
                      {pr.completed}/{pr.total} effectuées
                    </span>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </div>

        <aside className="space-y-6">
          <ClientAccess
            clientId={client.id}
            email={client.email}
            hasAccount={access.hasAccount}
            portalActive={access.active}
            clientActive={client.status === "active"}
          />

          {checkings && (
            <Panel
              title="Checkings (tous les 3 mois)"
              action={checkings.due && client.status === "active" ? <Pill tone="warn">À faire</Pill> : undefined}
            >
              <p className="px-5 py-3 text-sm text-in-muted">
                {checkings.inProgress ? "Un checking est en cours. " : ""}
                {checkings.due ? "À faire depuis le" : "Prochain checking le"} {formatDate(checkings.nextOn)}
              </p>
              {checkings.done.length > 0 && (
                <ul className="divide-y divide-in-border border-t border-in-border">
                  {checkings.done.map((c) => (
                    <li key={c.consultationId} className="flex items-center justify-between gap-3 px-5 py-2.5 text-sm">
                      <Link href={`/insights/consultations/${c.consultationId}/compte-rendu`} className="font-medium hover:underline">
                        {formatDate(c.date)}
                      </Link>
                      <span className="text-xs text-in-muted">{c.sentAt ? "Envoyé au client" : "Pas encore envoyé"}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          )}

          {showFeedback && (
            <Panel title="Note du coach">
              {ratings.average === null ? (
                <p className="px-5 py-4 text-sm text-in-muted">
                  Aucune note signée pour l’instant.
                  {ratings.pending > 0 && ` ${ratings.pending} en attente de signature du client.`}
                </p>
              ) : (
                <dl className="divide-y divide-in-border text-sm">
                  <div className="flex items-center justify-between gap-3 px-5 py-3">
                    <dt className="text-in-muted">Moyenne (notes signées)</dt>
                    <dd>
                      <RatingBadge rating={ratings.average} />
                    </dd>
                  </div>
                  {ratings.latest !== null && (
                    <div className="flex items-center justify-between gap-3 px-5 py-3">
                      <dt className="text-in-muted">Dernière note</dt>
                      <dd>
                        <RatingBadge rating={ratings.latest} />
                      </dd>
                    </div>
                  )}
                  <div className="flex justify-between gap-3 px-5 py-3">
                    <dt className="text-in-muted">Notes signées</dt>
                    <dd className="tabular-nums">{ratings.count}</dd>
                  </div>
                  {ratings.pending > 0 && (
                    <div className="flex justify-between gap-3 px-5 py-3">
                      <dt className="text-in-muted">En attente de signature</dt>
                      <dd className="tabular-nums text-in-warn">{ratings.pending}</dd>
                    </div>
                  )}
                </dl>
              )}
            </Panel>
          )}

          <Panel title="Coordonnées">
            <dl className="divide-y divide-in-border text-sm">
              <div className="flex items-center gap-3 px-5 py-3">
                <IconPhone className="h-4 w-4 text-in-faint" />
                <dt className="sr-only">Téléphone</dt>
                <dd>
                  <a href={`tel:${client.phone.replace(/\s/g, "")}`} className="hover:underline">
                    {client.phone}
                  </a>
                </dd>
              </div>
              <div className="flex items-center gap-3 px-5 py-3">
                <IconMail className="h-4 w-4 text-in-faint" />
                <dt className="sr-only">E-mail</dt>
                <dd className="min-w-0 truncate">
                  <a href={`mailto:${client.email}`} className="hover:underline">
                    {client.email}
                  </a>
                </dd>
              </div>
              <div className="flex justify-between gap-3 px-5 py-3">
                <dt className="text-in-muted">Coach référent</dt>
                <dd className="font-medium">{coach?.name ?? "Aucun"}</dd>
              </div>
              <div className="flex justify-between gap-3 px-5 py-3">
                <dt className="text-in-muted">Client depuis</dt>
                <dd>{formatDate(memberSince)}</dd>
              </div>
            </dl>
          </Panel>

          <Panel
            title="Notes"
            action={
              <Link href={`/insights/clients/${client.id}/modifier`} className="text-xs font-medium text-in-accent-text hover:underline">
                Modifier
              </Link>
            }
          >
            <p className="px-5 py-4 text-sm leading-relaxed whitespace-pre-line text-in-muted">
              {client.notes || "Aucune note pour ce client."}
            </p>
          </Panel>

          <Panel title="Activité">
            {activity.length === 0 ? (
              <p className="px-5 py-4 text-sm text-in-muted">Aucune activité.</p>
            ) : (
              <ol className="space-y-0 px-5 py-2">
                {activity.map((a) => (
                  <li key={a.id} className="relative border-l border-in-border py-2.5 pl-4">
                    <span
                      aria-hidden="true"
                      className={`absolute top-4 -left-[3.5px] h-1.5 w-1.5 rounded-full ${
                        a.type === "session_voided" ? "bg-in-warn" : "bg-in-accent"
                      }`}
                    />
                    <p className="text-[0.8rem] leading-snug">{a.message}</p>
                    <time dateTime={a.createdAt} className="text-[0.7rem] text-in-faint">
                      {formatRelative(a.createdAt)}
                    </time>
                  </li>
                ))}
              </ol>
            )}
          </Panel>

          {pack && progress && progress.remaining > 0 && (
            <div className="flex justify-end">
              <RenewPack action={renew} today={today} variant="secondary" />
            </div>
          )}
        </aside>
      </div>
    </>
  );
}

/** Only what the history shows; feedback and ratings only for those allowed to see them. */
function sessionView(s: TrainingSession, showFeedback: boolean): SessionView {
  const hasFeedback = s.feedbackRating !== null || !!s.feedbackExperience || !!s.feedbackDiscomfort;
  return {
    id: s.id,
    performedOn: s.performedOn,
    recordedAt: s.recordedAt,
    status: s.status,
    voidedAt: s.voidedAt,
    voidReason: s.voidReason,
    clientSignedAt: s.clientSignedAt,
    clientChangedFeedback: s.clientChangedFeedback,
    feedbackExperience: showFeedback ? s.feedbackExperience : null,
    feedbackDiscomfort: showFeedback ? s.feedbackDiscomfort : null,
    feedbackRating: showFeedback ? s.feedbackRating : null,
    feedbackRatingByCoach: showFeedback ? s.feedbackRatingByCoach : null,
    hasFeedback,
  };
}
