import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { IconChevronRight } from "@/components/insights/icons";
import { PaymentDecision } from "@/components/insights/programmes/ProgrammeAdmin";
import { EmptyState, PageHeader, PageSkeleton, Panel, Pill } from "@/components/insights/ui";
import { AccessPill } from "@/components/programmes/member/AccessPill";
import { requireAdmin } from "@/lib/insights/auth/access";
import { paymentLabel } from "@/lib/payment";
import { PROGRAMME_MONTHS, formatLongDate } from "@/lib/programmes/model";
import { getProgrammesAdmin, listVideos } from "@/lib/programmes/service";
import { formatPrice, programmes } from "@/lib/site";

export const metadata: Metadata = { title: "Programmes en ligne" };

const when = (iso: string) =>
  new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Dakar" }).format(
    new Date(iso),
  );

export default function ProgrammesPage() {
  return (
    <>
      <PageHeader
        title="Programmes en ligne"
        description="Paiements à vérifier, membres et vidéos des programmes (6 mois, un mois débloqué par paiement)."
      />
      <Suspense fallback={<PageSkeleton rows={6} />}>
        <Content />
      </Suspense>
    </>
  );
}

async function Content() {
  const admin = await requireAdmin();
  const [{ toVerify, history, enrollments }, videoCounts] = await Promise.all([
    getProgrammesAdmin(admin),
    Promise.all(programmes.map(async (p) => [p.slug, (await listVideos(p.slug)).length] as const)),
  ]);
  const counts = new Map(videoCounts);
  const active = enrollments.filter((e) => e.access.active).length;

  return (
    <div className="space-y-6">
      <Panel
        title={
          <span className="flex items-center gap-2">
            Paiements à vérifier
            {toVerify.length > 0 && <Pill tone="warn">{toVerify.length}</Pill>}
          </span>
        }
      >
        {toVerify.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-in-muted">Aucun paiement en attente.</p>
        ) : (
          <ul className="divide-y divide-in-border">
            {toVerify.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
                <div className="min-w-0 text-sm">
                  <p className="font-medium">
                    {p.member.firstName} {p.member.lastName}
                    <span className="font-normal text-in-muted">
                      {" "}
                      · {p.title}, mois {p.month}/{PROGRAMME_MONTHS}
                    </span>
                  </p>
                  <p className="mt-0.5 text-in-muted">
                    <span className="font-medium text-in-fg tabular-nums">{formatPrice(p.amount)}</span> par{" "}
                    {paymentLabel(p.method)} · réf. <span className="font-mono text-in-fg">{p.reference}</span>
                  </p>
                  <p className="mt-0.5 text-xs text-in-faint">
                    {p.member.phone} · {p.member.email} · envoyé le {when(p.submittedAt)}
                  </p>
                </div>
                <PaymentDecision paymentId={p.id} member={`${p.member.firstName} ${p.member.lastName}`} reference={p.reference} />
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <Panel title={`Membres · ${active} accès actif${active > 1 ? "s" : ""}`}>
          {enrollments.length === 0 ? (
            <EmptyState title="Aucun membre pour l’instant" text="Les inscriptions du site apparaîtront ici." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[36rem] text-left text-sm">
                <thead>
                  <tr className="border-b border-in-border text-xs text-in-muted">
                    <th scope="col" className="px-5 py-3 font-medium">Membre</th>
                    <th scope="col" className="px-3 py-3 font-medium">Programme</th>
                    <th scope="col" className="px-3 py-3 font-medium">Mois</th>
                    <th scope="col" className="px-3 py-3 font-medium">Accès jusqu’au</th>
                    <th scope="col" className="px-5 py-3 font-medium">Statut</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-in-border">
                  {enrollments.map(({ enrollment, member, title, access }) => (
                    <tr key={enrollment.id}>
                      <td className="px-5 py-3">
                        <span className="block font-medium">
                          {member.firstName} {member.lastName}
                        </span>
                        <span className="block text-xs text-in-muted">{member.phone}</span>
                      </td>
                      <td className="px-3 py-3 text-in-muted">{title}</td>
                      <td className="px-3 py-3 tabular-nums">
                        {access.unlockedMonths}/{PROGRAMME_MONTHS}
                      </td>
                      <td className="px-3 py-3 text-in-muted tabular-nums">
                        {access.accessUntil ? formatLongDate(access.accessUntil) : "–"}
                      </td>
                      <td className="px-5 py-3">
                        <AccessPill access={access} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>

        <Panel title="Vidéos par programme">
          <ul className="divide-y divide-in-border">
            {programmes.map((p) => (
              <li key={p.slug}>
                <Link
                  href={`/insights/programmes/${p.slug}`}
                  className="flex items-center justify-between gap-3 px-5 py-3 text-sm transition-colors hover:bg-in-subtle"
                >
                  <span>
                    <span className="block font-medium">{p.title}</span>
                    <span className="block text-xs text-in-muted">
                      {counts.get(p.slug) ? `${counts.get(p.slug)} vidéo${counts.get(p.slug)! > 1 ? "s" : ""}` : "Aucune vidéo"}
                    </span>
                  </span>
                  <IconChevronRight className="h-4 w-4 text-in-faint" />
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      {history.length > 0 && (
        <Panel title="Derniers paiements traités">
          <ul className="divide-y divide-in-border">
            {history.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-sm">
                <span>
                  <span className="font-medium">
                    {p.member.firstName} {p.member.lastName}
                  </span>
                  <span className="text-in-muted">
                    {" "}
                    · {p.title}, mois {p.month} · {formatPrice(p.amount)} · réf. {p.reference}
                    {p.decidedAt && ` · ${when(p.decidedAt)}`}
                  </span>
                </span>
                {p.status === "paid" ? <Pill tone="ok">Confirmé</Pill> : <Pill tone="urgent">Introuvable</Pill>}
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  );
}
