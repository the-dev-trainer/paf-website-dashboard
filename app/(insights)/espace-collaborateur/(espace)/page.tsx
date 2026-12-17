import type { Metadata } from "next";
import { Suspense } from "react";
import { ShareCode } from "@/components/collaborators/ShareCode";
import { MonthProgress, Tiles } from "@/components/collaborators/Earnings";
import { PageHeader, PageSkeleton, Panel } from "@/components/insights/ui";
import { COMMISSION, MONTHLY_MAX, PROMO_DISCOUNT } from "@/lib/collaborators/model";
import { getCollaboratorSpace, requireCollaborator } from "@/lib/collaborators/service";
import { formatPrice, site } from "@/lib/site";

export const metadata: Metadata = { title: "Mon code promo" };

export default function CollaboratorHome() {
  return (
    <Suspense fallback={<PageSkeleton rows={6} />}>
      <Home />
    </Suspense>
  );
}

const NOTICE = {
  pending: "Votre demande est en attente. Votre code fonctionnera dès que notre équipe l’aura validée : ne le partagez pas encore.",
  blocked: "Votre code promo est désactivé : il ne peut plus être utilisé. Vos commissions déjà gagnées restent dues. Pour toute question, contactez-nous.",
};

async function Home() {
  const me = await requireCollaborator();
  const { earnings: e } = await getCollaboratorSpace(me.id);
  const active = me.status === "active";
  return (
    <>
      <PageHeader title={`Bonjour ${me.firstName}`} description="Votre code promo et vos résultats." />
      {me.status !== "active" && (
        <p role="status" className={`mb-6 rounded-xl p-4 text-sm leading-relaxed ${me.status === "pending" ? "bg-in-warn-soft text-in-warn" : "bg-in-urgent-soft text-in-urgent"}`}>
          {NOTICE[me.status]}
        </p>
      )}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:items-start">
        <Panel title="Mon code promo" bodyClassName="p-5">
          <ShareCode code={me.code} link={`${site.url}/inscription?code=${me.code}`} active={active} />
          <ul className="mt-5 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-in-muted">
            <li>
              Vous gagnez {formatPrice(COMMISSION)} par nouveau client inscrit sur le site avec ce code, une fois son paiement vérifié.
            </li>
            <li>Votre client paie {formatPrice(PROMO_DISCOUNT)} de moins sur son premier paiement.</li>
            <li>Vos commissions sont limitées à {formatPrice(MONTHLY_MAX)} par mois.</li>
          </ul>
        </Panel>
        <Panel title="Ce mois-ci" bodyClassName="p-5">
          <MonthProgress month={e.month} />
        </Panel>
      </div>
      <Tiles
        className="mt-6"
        tiles={[
          ["Clients amenés", String(e.successful)],
          ["Paiements en attente", String(e.pending)],
          ["À recevoir", formatPrice(Math.max(0, e.due))],
        ]}
      />
    </>
  );
}
