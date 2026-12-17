import type { Metadata } from "next";
import { Suspense } from "react";
import { MonthProgress, Tiles } from "@/components/collaborators/Earnings";
import { EmptyState, PageHeader, PageSkeleton, Panel } from "@/components/insights/ui";
import { getCollaboratorSpace, requireCollaborator } from "@/lib/collaborators/service";
import { methodLabel } from "@/lib/finance/model";
import { formatDate } from "@/lib/insights/domain/dates";
import { formatPrice } from "@/lib/site";

export const metadata: Metadata = { title: "Mes gains" };

export default function MyEarningsPage() {
  return (
    <>
      <PageHeader title="Mes gains" description="Vos commissions et les versements reçus." />
      <Suspense fallback={<PageSkeleton rows={4} />}>
        <Earnings />
      </Suspense>
    </>
  );
}

async function Earnings() {
  const { earnings: e, payouts } = await getCollaboratorSpace((await requireCollaborator()).id);
  return (
    <div className="space-y-6">
      <Tiles
        tiles={[
          ["Total gagné", formatPrice(e.earned)],
          ["Déjà versé", formatPrice(e.paid)],
          ["À recevoir", formatPrice(Math.max(0, e.due))],
        ]}
      />
      {e.due < 0 && (
        <p className="rounded-xl bg-in-warn-soft p-4 text-sm text-in-warn">
          Un paiement a été annulé après le versement de sa commission : {formatPrice(-e.due)} seront déduits de vos prochaines commissions.
        </p>
      )}
      <Panel title="Ce mois-ci" bodyClassName="p-5">
        <MonthProgress month={e.month} />
      </Panel>
      <Panel title="Versements">
        {payouts.length === 0 ? (
          <EmptyState title="Aucun versement pour le moment" text="Notre équipe vous verse vos commissions, puis les enregistre ici." />
        ) : (
          <ul className="divide-y divide-in-border">
            {payouts.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 px-5 py-4 text-sm">
                <div>
                  <p className="font-medium">{formatDate(p.date)}</p>
                  <p className="text-xs text-in-muted">{methodLabel(p.method)}</p>
                </div>
                <span className="font-semibold tabular-nums">{formatPrice(p.amount)}</span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
