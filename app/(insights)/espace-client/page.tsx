import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ReferralCard } from "@/components/client-space/ReferralCard";
import { SignFeedback } from "@/components/client-space/SignFeedback";
import { PackRecap } from "@/components/insights/clients/PackRecap";
import { UpcomingSessions } from "@/components/client-space/UpcomingSessions";
import { IconAlert, IconCheck, IconLogout } from "@/components/insights/icons";
import { ClientPresence } from "@/components/insights/Presence";
import { Toaster } from "@/components/insights/Toaster";
import { Avatar, btn, PackPill, PageSkeleton, Panel, Pill, ProgressBar } from "@/components/insights/ui";
import { clientReferral } from "@/lib/finance/service";
import { planLabel } from "@/lib/packs";
import { site } from "@/lib/site";
import { requireClient } from "@/lib/insights/auth/dal";
import { formatDate, monthsBetween, todayISO } from "@/lib/insights/domain/dates";
import { getClientSpace } from "@/lib/insights/services/queries";
import { clientSignOut } from "./actions";

export const metadata: Metadata = { title: "Mon espace" };

// Private, per-request page.
export const instant = false;

const MARK = {
  maskImage: "url(/images/logo/paf-mark.png)",
  WebkitMaskImage: "url(/images/logo/paf-mark.png)",
  maskSize: "contain",
  WebkitMaskSize: "contain",
  maskRepeat: "no-repeat",
  WebkitMaskRepeat: "no-repeat",
} as React.CSSProperties;

export default function ClientSpacePage() {
  return (
    <Toaster>
      <div className="min-h-svh bg-in-bg">
        <Suspense
          fallback={
            <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
              <PageSkeleton rows={6} />
            </div>
          }
        >
          <ClientSpace />
        </Suspense>
      </div>
    </Toaster>
  );
}

async function ClientSpace() {
  const me = await requireClient();
  const [data, referral] = await Promise.all([getClientSpace(me.id), clientReferral(me.id)]);
  if (!data) notFound();
  const { client, coach, pack, progress, expired, sessions, upcoming, cancelled, cancellations, toSign, recaps, memberSince } = data;
  const recapsToSign = recaps.filter((r) => r.status === "client");
  const signedRecaps = recaps.filter((r) => r.status === "coach" || r.status === "done");
  const today = todayISO();
  const months = monthsBetween(memberSince, today);

  return (
    <>
      <ClientPresence />
      <header className="border-b border-in-border bg-in-surface">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-3">
            <span aria-hidden="true" className="block h-6 w-7 bg-in-accent" style={MARK} />
            <span className="text-sm font-semibold">Mon espace</span>
          </Link>
          <form action={clientSignOut}>
            <button type="submit" className={btn("ghost", "sm")}>
              <IconLogout className="h-4 w-4" />
              Se déconnecter
            </button>
          </form>
        </div>
      </header>

      <main id="contenu" className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6 lg:py-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-[1.6rem] leading-tight font-semibold tracking-[-0.015em]">Bonjour {client.firstName}</h1>
            <p className="mt-1 text-sm text-in-muted">Voici où vous en êtes dans votre accompagnement.</p>
            <p className="mt-3 inline-flex flex-wrap items-baseline gap-x-2 rounded-lg bg-in-accent-soft px-3.5 py-2 text-sm text-in-accent-text">
              <span className="font-semibold tabular-nums">
                {months === 0 ? "Votre premier mois avec nous" : `${months} mois avec nous`}
              </span>
              <span className="text-xs">depuis le {formatDate(memberSince)}</span>
            </p>
          </div>
          {coach && (
            <p className="flex items-center gap-2.5 text-sm text-in-muted">
              <Avatar name={coach.name} src={coach.avatar} size={32} />
              Suivi par <span className="font-medium text-in-fg">{coach.name}</span>
            </p>
          )}
        </div>

        {/* Alerts */}
        {progress && progress.level !== "normal" && (
          <div
            role="alert"
            className={`flex gap-3 rounded-xl p-4 ${
              progress.level === "warning"
                ? "bg-in-warn-soft text-in-warn"
                : progress.level === "urgent"
                  ? "bg-in-urgent-soft text-in-urgent"
                  : "bg-in-done-soft text-in-done"
            }`}
          >
            {progress.level === "completed" ? (
              <IconCheck className="mt-0.5 h-5 w-5 shrink-0" />
            ) : (
              <IconAlert className="mt-0.5 h-5 w-5 shrink-0" />
            )}
            <div>
              <p className="text-sm font-semibold">
                {progress.level === "warning"
                  ? "Plus que 2 séances sur votre pack"
                  : progress.level === "urgent"
                    ? "Il vous reste une seule séance"
                    : "Votre pack est terminé"}
              </p>
              <p className="mt-0.5 text-[0.85rem] text-in-fg/75">
                {progress.level === "completed"
                  ? "Bravo, vous avez fait toutes vos séances. Parlez à votre coach pour continuer."
                  : "Pensez à renouveler votre pack auprès de votre coach pour ne pas interrompre votre suivi."}
              </p>
            </div>
          </div>
        )}

        {cancellations?.locked && (
          <div role="alert" className="flex gap-3 rounded-xl bg-in-urgent-soft p-4 text-in-urgent">
            <IconAlert className="mt-0.5 h-5 w-5 shrink-0" />
            <div>
              <p className="text-sm font-semibold">Vous ne pouvez plus annuler de séance</p>
              <p className="mt-0.5 text-[0.85rem] text-in-fg/75">
                Vous avez déjà annulé {cancellations.max} séances sur ce pack. En cas d’empêchement, contactez directement
                votre coach.
              </p>
            </div>
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="min-w-0 space-y-6">
            {/* Feedback to sign */}
            {toSign.length > 0 && (
              <Panel
                title="Votre avis sur vos séances"
                action={<Pill tone="warn">{toSign.length} à signer</Pill>}
              >
                <SignFeedback sessions={toSign} />
              </Panel>
            )}

            {/* End-of-pack recap to sign */}
            {recapsToSign.map((r) => (
              <section key={r.packId} id={`bilan-${r.packId}`} className="rounded-xl border border-in-accent/40 bg-in-surface p-5 sm:p-6">
                <p className="mb-1 text-[0.8rem] font-medium text-in-accent-text">Votre pack est terminé, bravo !</p>
                <p className="mb-5 text-sm text-in-muted">
                  Voici le bilan de votre travail. Vérifiez-le puis signez-le : votre coach le signera ensuite.
                </p>
                <PackRecap recap={r} coachName={coach?.name ?? "coach"} audience="client" signAs="client" />
              </section>
            ))}

            {/* Progress */}
            {pack && progress ? (
              <section className="rounded-xl border border-in-border bg-in-surface">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-in-border px-5 py-3.5">
                  <div className="flex items-center gap-3">
                    <h2 className="text-sm font-semibold">{planLabel(pack.plan ?? null, pack.totalSessions)}</h2>
                    <PackPill level={progress.level} />
                    {expired && <Pill tone="urgent">Expiré</Pill>}
                  </div>
                  <p className="text-xs text-in-muted">
                    Depuis le {formatDate(pack.startDate)}
                    {pack.expiresAt && ` · valable jusqu’au ${formatDate(pack.expiresAt)}`}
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
                    <div className="text-right">
                      <p className="text-xs text-in-muted">Séances restantes</p>
                      <p
                        className={`mt-1 text-[2rem] leading-none font-semibold tabular-nums ${
                          progress.level === "urgent" ? "text-in-urgent" : progress.level === "warning" ? "text-in-warn" : ""
                        }`}
                      >
                        {progress.remaining}
                      </p>
                    </div>
                  </div>
                  <div className="mt-5">
                    <ProgressBar progress={progress} size="lg" label="Progression de votre pack" />
                  </div>
                  <p className="mt-3 text-[0.8rem] text-in-muted">
                    {Math.round(progress.ratio * 100)} % de votre pack réalisé
                    {sessions[0] && `, dernière séance le ${formatDate(sessions[0].performedOn)}`}.
                  </p>
                </div>
              </section>
            ) : (
              <Panel title="Mon pack">
                <p className="px-5 py-5 text-sm text-in-muted">
                  Vous n’avez pas de pack en cours. Contactez votre coach pour en démarrer un.
                </p>
              </Panel>
            )}

            {pack && cancellations && (
              <Panel
                title="Mes prochaines séances"
                action={
                  <Pill tone={cancellations.locked ? "urgent" : cancellations.used > 0 ? "warn" : "neutral"}>
                    {cancellations.left > 0
                      ? `${cancellations.left} annulation${cancellations.left > 1 ? "s" : ""} possible${cancellations.left > 1 ? "s" : ""}`
                      : "Plus d’annulation possible"}
                  </Pill>
                }
              >
                <UpcomingSessions
                  bookings={upcoming.map((b) => ({ id: b.id, date: b.date, time: b.time }))}
                  allowance={cancellations}
                  today={today}
                />
              </Panel>
            )}
            {signedRecaps.length > 0 && (
              <Panel title="Mes bilans">
                <ul className="divide-y divide-in-border">
                  {signedRecaps.map((r) => (
                    <li key={r.packId} className="px-5 py-3">
                      <details>
                        <summary className="cursor-pointer text-sm font-medium select-none">
                          {r.label}
                          <span className="ml-2 text-xs font-normal text-in-muted">
                            {r.status === "done" ? "signé par vous et votre coach" : "en attente de votre coach"}
                          </span>
                        </summary>
                        <div className="mt-4">
                          <PackRecap recap={r} coachName={coach?.name ?? "coach"} audience="client" signAs={null} />
                        </div>
                      </details>
                    </li>
                  ))}
                </ul>
              </Panel>
            )}
          </div>

          <aside className="space-y-6">
            {referral?.enabled && <ReferralCard referral={referral} link={`${site.url}/inscription?code=${referral.code}`} />}
            <Panel title="Séances effectuées">
              {sessions.length === 0 ? (
                <p className="px-5 py-4 text-sm text-in-muted">Aucune séance pour le moment.</p>
              ) : (
                <ol className="divide-y divide-in-border">
                  {sessions.map((s, i) => (
                    <li key={s.id} className="flex items-center justify-between gap-3 px-5 py-2.5 text-sm">
                      <span className="flex items-center gap-1.5">
                        {formatDate(s.performedOn)}
                        {s.signed && <IconCheck className="h-3.5 w-3.5 text-in-ok" aria-label="Avis signé" />}
                      </span>
                      <span className="text-xs text-in-faint tabular-nums">
                        {sessions.length - i}/{progress?.total}
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </Panel>

            {cancellations && (
              <Panel title="Annulations">
                <div className="px-5 py-4">
                  <p className="text-sm">
                    <span className="font-semibold tabular-nums">
                      {cancellations.used}/{cancellations.max}
                    </span>{" "}
                    <span className="text-in-muted">annulations utilisées sur ce pack</span>
                  </p>
                  <p className="mt-1.5 text-xs text-in-faint">
                    Vous pouvez annuler {cancellations.max} séances par pack. Au delà, contactez votre coach.
                  </p>
                </div>
                {cancelled.length > 0 && (
                  <ul className="divide-y divide-in-border border-t border-in-border">
                    {cancelled.map((b) => (
                      <li key={b.id} className="flex items-center justify-between gap-3 px-5 py-2.5 text-sm">
                        <span className="text-in-muted line-through">
                          {formatDate(b.date)} à {b.time}
                        </span>
                        <span className="text-xs text-in-faint">{b.by === "coach" ? "par le coach" : "par vous"}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>
            )}
          </aside>
        </div>
      </main>
    </>
  );
}
