import type { Metadata } from "next";
import { Suspense } from "react";
import { CollaboratorsBoard } from "@/components/insights/finance/CollaboratorsBoard";
import { DatabaseNotice } from "@/components/insights/finance/DatabaseNotice";
import { T } from "@/components/insights/i18n";
import { EmptyState, PageHeader, PageSkeleton, Panel, Pill } from "@/components/insights/ui";
import { CLIENT_STATUS } from "@/lib/collaborators/model";
import { listCollaborators } from "@/lib/collaborators/service";
import { ifReady } from "@/lib/finance/service";
import { requireAdmin } from "@/lib/insights/auth/access";
import { formatRelative, todayISO } from "@/lib/insights/domain/dates";
import { formatPrice } from "@/lib/site";

export const metadata: Metadata = { title: "Collaborateurs" };

export default function CollaboratorsPage() {
  return (
    <>
      <PageHeader
        title="Collaborateurs"
        description="Ils amènent de nouveaux clients avec leur code promo. Une commission compte quand le paiement du client est vérifié."
      />
      <Suspense fallback={<PageSkeleton rows={6} />}>
        <Content />
      </Suspense>
    </>
  );
}

async function Content() {
  const admin = await requireAdmin();
  const data = await ifReady(listCollaborators(admin));
  if (!data) return <DatabaseNotice />;
  const { people, clients } = data;
  const tiles: [string, string][] = [
    ["À valider", String(people.filter((p) => p.status === "pending").length)],
    ["Collaborateurs actifs", String(people.filter((p) => p.status === "active").length)],
    ["Clients amenés", String(people.reduce((n, p) => n + p.successful, 0))],
    ["Commissions à verser", formatPrice(people.reduce((n, p) => n + Math.max(0, p.due), 0))],
  ];
  return (
    <div className="space-y-6">
      <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {tiles.map(([label, value]) => (
          <div key={label} className="rounded-xl border border-in-border bg-in-surface p-5">
            <dt className="text-xs font-medium text-in-muted">
              <T>{label}</T>
            </dt>
            <dd className="mt-2 text-xl font-semibold tracking-tight tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <Panel title="Collaborateurs">
        {people.length === 0 ? (
          <EmptyState title="Aucun collaborateur pour le moment" text="Ils s’inscrivent sur le site : S’inscrire, puis Collaborateur." />
        ) : (
          <CollaboratorsBoard people={people} today={todayISO()} />
        )}
      </Panel>
      <Panel title="Clients amenés par les collaborateurs">
        {clients.length === 0 ? (
          <EmptyState title="Aucun client amené pour le moment" />
        ) : (
          <ul className="divide-y divide-in-border">
            {clients.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-sm">
                <div>
                  <p className="font-medium">
                    {c.name}{" "}
                    <span className="font-normal text-in-muted">
                      <T>amené par</T> {c.by}
                    </span>
                  </p>
                  <p className="text-xs text-in-muted">
                    <T>{formatRelative(c.createdAt)}</T>
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  {c.commission > 0 && <span className="font-semibold tabular-nums">{formatPrice(c.commission)}</span>}
                  <Pill tone={CLIENT_STATUS[c.status].tone}>
                    <T>{CLIENT_STATUS[c.status].label}</T>
                  </Pill>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
