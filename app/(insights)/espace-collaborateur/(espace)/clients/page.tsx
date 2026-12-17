import type { Metadata } from "next";
import { Suspense } from "react";
import { EmptyState, PageHeader, PageSkeleton, Panel, Pill } from "@/components/insights/ui";
import { CLIENT_STATUS } from "@/lib/collaborators/model";
import { getCollaboratorSpace, requireCollaborator } from "@/lib/collaborators/service";
import { formatDate } from "@/lib/insights/domain/dates";
import { formatPrice } from "@/lib/site";

export const metadata: Metadata = { title: "Mes clients" };

export default function MyClientsPage() {
  return (
    <>
      <PageHeader title="Mes clients" description="Les personnes inscrites sur le site avec votre code promo." />
      <Suspense fallback={<PageSkeleton rows={4} />}>
        <Clients />
      </Suspense>
    </>
  );
}

async function Clients() {
  const { clients } = await getCollaboratorSpace((await requireCollaborator()).id);
  return (
    <Panel>
      {clients.length === 0 ? (
        <EmptyState title="Aucun client pour le moment" text="Dès qu’une personne s’inscrit avec votre code, elle apparaît ici." />
      ) : (
        <ul className="divide-y divide-in-border">
          {clients.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 text-sm">
              <div>
                <p className="font-medium">{c.name}</p>
                <p className="text-xs text-in-muted">Inscription du {formatDate(c.date.slice(0, 10))}</p>
              </div>
              <div className="flex items-center gap-3">
                {c.commission > 0 && <span className="font-semibold tabular-nums">{formatPrice(c.commission)}</span>}
                <Pill tone={CLIENT_STATUS[c.status].tone}>{CLIENT_STATUS[c.status].label}</Pill>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
