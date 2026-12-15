import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AutoRefresh } from "@/components/consultations/PaymentClient";
import { IconAlert, IconArrowLeft, IconCheck } from "@/components/insights/icons";
import { PageSkeleton, Panel, Pill } from "@/components/insights/ui";
import { AccessPill } from "@/components/programmes/member/AccessPill";
import { MemberHeader } from "@/components/programmes/member/MemberHeader";
import { MemberPayment } from "@/components/programmes/member/MemberPayment";
import { VideoLibrary } from "@/components/programmes/member/VideoLibrary";
import { paymentLabel } from "@/lib/payment";
import { ACCESS_DAYS, PROGRAMME_MONTHS, formatLongDate, renewFrom } from "@/lib/programmes/model";
import { getMemberProgramme, listMemberProgrammes, requireMember, type MemberProgramme } from "@/lib/programmes/service";
import { PROGRAMME_PRICE, formatPrice } from "@/lib/site";

export const metadata: Metadata = { title: "Mon programme" };

// Private, per-request page.
export const instant = false;

export default function MemberProgrammePage({ params }: PageProps<"/mon-programme/[slug]">) {
  return (
    <div className="min-h-svh bg-in-bg">
      <MemberHeader />
      <main id="contenu" className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:py-10">
        <Suspense fallback={<PageSkeleton rows={6} />}>
          <Programme params={params} />
        </Suspense>
      </main>
    </div>
  );
}

async function Programme({ params }: Pick<PageProps<"/mon-programme/[slug]">, "params">) {
  const { slug } = await params;
  const member = await requireMember();
  const [data, all] = await Promise.all([getMemberProgramme(member, slug), listMemberProgrammes(member)]);
  if (!data) notFound();
  const { title, access, payments, months } = data;

  return (
    <div className="space-y-6">
      {all.length > 1 && (
        <Link href="/mon-programme" className="inline-flex items-center gap-1.5 text-sm text-in-muted hover:text-in-fg">
          <IconArrowLeft className="h-4 w-4" /> Mes programmes
        </Link>
      )}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-in-muted">Bonjour {member.firstName}</p>
          <h1 className="mt-0.5 text-[1.6rem] leading-tight font-semibold tracking-[-0.015em]">{title}</h1>
          <p className="mt-1 text-sm text-in-muted">
            {access.unlockedMonths ? `Mois ${access.unlockedMonths} sur ${PROGRAMME_MONTHS}` : "Programme en ligne"}
            {access.active && access.accessUntil && ` · accès jusqu’au ${formatLongDate(access.accessUntil)}`}
          </p>
        </div>
        <AccessPill access={access} />
      </div>

      <Status data={data} slug={slug} />

      <Panel title="Mes vidéos" bodyClassName="p-5">
        <VideoLibrary months={months} initialMonth={Math.max(1, access.unlockedMonths)} />
      </Panel>

      {payments.length > 0 && (
        <Panel title="Mes paiements">
          <ul className="divide-y divide-in-border">
            {[...payments].reverse().map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-sm">
                <span>
                  <span className="font-medium">Mois {p.month}</span>
                  <span className="text-in-muted">
                    {" "}
                    · {formatPrice(p.amount)} par {paymentLabel(p.method)} · réf. {p.reference}
                  </span>
                </span>
                {p.status === "paid" ? (
                  <Pill tone="ok">
                    Confirmé{p.accessUntil ? `, jusqu’au ${formatLongDate(p.accessUntil)}` : ""}
                  </Pill>
                ) : p.status === "submitted" ? (
                  <Pill tone="warn">En vérification</Pill>
                ) : (
                  <Pill tone="urgent">Non retrouvé</Pill>
                )}
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  );
}

function Status({ data, slug }: { data: MemberProgramme; slug: string }) {
  const { access } = data;
  const price = formatPrice(PROGRAMME_PRICE);

  if (access.pending)
    return (
      <Notice tone="warn" title="Paiement en cours de vérification">
        <AutoRefresh seconds={30} />
        Nous avons bien reçu votre référence {paymentLabel(access.pending.method)} ({access.pending.reference}) pour le mois{" "}
        {access.pending.month}. Dès qu’elle est vérifiée, {access.pending.month === 1 ? "vos vidéos s’ouvrent" : "le mois suivant s’ouvre"}{" "}
        et vous recevez un e-mail. Cette page se met à jour toute seule.
      </Notice>
    );

  if (access.completed)
    return (
      <Notice tone="ok" title="Programme terminé, bravo !">
        Vous avez suivi les {PROGRAMME_MONTHS} mois du programme. Écrivez-nous pour la suite de votre progression.
      </Notice>
    );

  if (access.canPay && access.nextMonth) {
    const first = access.nextMonth === 1;
    return (
      <Panel
        title={first ? "Payer le premier mois" : `Payer le mois ${access.nextMonth} sur ${PROGRAMME_MONTHS}`}
        bodyClassName="p-5"
      >
        {access.rejected && (
          <p role="alert" className="mb-5 flex gap-2.5 rounded-lg bg-in-urgent-soft px-3 py-2.5 text-[0.85rem] text-in-urgent">
            <IconAlert className="mt-0.5 h-4 w-4 shrink-0" />
            Nous n’avons pas retrouvé votre paiement avec la référence « {access.rejected.reference} ». Vérifiez-la dans votre
            historique, puis renvoyez-la.
          </p>
        )}
        <p className="mb-5 text-sm leading-relaxed text-in-muted">
          {first
            ? `Envoyez ${price} par Wave ou Orange Money, puis saisissez la référence de la transaction. Après vérification, les vidéos du mois 1 s’ouvrent pour ${ACCESS_DAYS} jours.`
            : access.active
              ? `Votre accès se termine le ${formatLongDate(access.accessUntil!)}. Renouvelez dès maintenant : les ${ACCESS_DAYS} nouveaux jours s’ajoutent à la suite, sans perdre un jour, et le mois ${access.nextMonth} s’ouvre.`
              : `Votre accès a pris fin. Payez le mois ${access.nextMonth} pour retrouver vos vidéos et débloquer la suite pendant ${ACCESS_DAYS} jours.`}
        </p>
        <div className="max-w-xl">
          <MemberPayment slug={slug} price={price} initialMethod={access.rejected?.method} />
        </div>
      </Panel>
    );
  }

  if (access.active && access.accessUntil)
    return (
      <Notice tone="ok" title={`Accès actif jusqu’au ${formatLongDate(access.accessUntil)}`}>
        {access.nextMonth
          ? `Vous pourrez payer le mois ${access.nextMonth} à partir du ${formatLongDate(renewFrom(access.accessUntil))}.`
          : "C’est le dernier mois du programme."}
      </Notice>
    );

  return null;
}

function Notice({ tone, title, children }: { tone: "ok" | "warn"; title: string; children: React.ReactNode }) {
  return (
    <div
      role="status"
      className={`flex gap-3 rounded-xl p-4 ${tone === "ok" ? "bg-in-ok-soft text-in-ok" : "bg-in-warn-soft text-in-warn"}`}
    >
      {tone === "ok" ? <IconCheck className="mt-0.5 h-5 w-5 shrink-0" /> : <IconAlert className="mt-0.5 h-5 w-5 shrink-0" />}
      <div>
        <p className="text-sm font-semibold">{title}</p>
        <p className="mt-0.5 text-[0.85rem] text-in-fg/75">{children}</p>
      </div>
    </div>
  );
}
