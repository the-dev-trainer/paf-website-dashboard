import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ClientFilters } from "@/components/insights/clients/ClientFilters";
import { IconClients, IconPlus } from "@/components/insights/icons";
import { Avatar, ButtonLink, EmptyState, PackPill, PageHeader, PageSkeleton, Pill, ProgressBar } from "@/components/insights/ui";
import { requireCoach } from "@/lib/insights/auth/dal";
import { formatDate } from "@/lib/insights/domain/dates";
import { packLabel } from "@/lib/insights/domain/packs";
import { fullName, listClientSummaries, matchesFilter, type ClientFilter } from "@/lib/insights/services/queries";

export const metadata: Metadata = { title: "Clients" };

const FILTERS: Record<string, ClientFilter> = { tous: "all", actifs: "active", inactifs: "inactive", alertes: "alert" };

export default function ClientsPage({ searchParams }: PageProps<"/insights/clients">) {
  return (
    <>
      <PageHeader
        title="Clients"
        description="Fiches clients, packs en cours et séances restantes."
        actions={
          <ButtonLink href="/insights/clients/nouveau">
            <IconPlus className="h-4 w-4" />
            Nouveau client
          </ButtonLink>
        }
      />
      <Suspense fallback={<PageSkeleton rows={8} />}>
        <ClientsTable searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function ClientsTable({ searchParams }: { searchParams: PageProps<"/insights/clients">["searchParams"] }) {
  await requireCoach();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : "";
  const statut = typeof sp.statut === "string" && sp.statut in FILTERS ? sp.statut : "tous";

  const matching = await listClientSummaries({ q });
  const rows = matching.filter((s) => matchesFilter(s, FILTERS[statut]));
  const counts = Object.fromEntries(
    Object.entries(FILTERS).map(([k, f]) => [k, matching.filter((s) => matchesFilter(s, f)).length]),
  );

  return (
    <section className="overflow-hidden rounded-xl border border-in-border bg-in-surface">
      <ClientFilters counts={counts} />

      {rows.length === 0 ? (
        <EmptyState
          icon={<IconClients />}
          title={q ? `Aucun client ne correspond à « ${q} »` : "Aucun client dans cette catégorie"}
          text={q ? "Vérifiez l’orthographe ou changez de filtre." : undefined}
          action={
            !q && statut === "tous" ? (
              <ButtonLink href="/insights/clients/nouveau">Ajouter un premier client</ButtonLink>
            ) : undefined
          }
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[46rem] text-left text-sm">
            <thead>
              <tr className="border-b border-in-border text-xs text-in-muted">
                <th scope="col" className="px-5 py-3 font-medium">Client</th>
                <th scope="col" className="px-3 py-3 font-medium">Pack</th>
                <th scope="col" className="w-[24%] px-3 py-3 font-medium">Séances</th>
                <th scope="col" className="px-3 py-3 font-medium">Dernière séance</th>
                <th scope="col" className="px-5 py-3 font-medium">Statut</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-in-border">
              {rows.map(({ client, coach, pack, progress, lastSessionOn, expired }) => (
                <tr key={client.id} className="group relative transition-colors hover:bg-in-subtle">
                  <td className="px-5 py-3">
                    <Link
                      href={`/insights/clients/${client.id}`}
                      className="flex items-center gap-3 after:absolute after:inset-0"
                    >
                      <Avatar name={fullName(client)} size={34} />
                      <span className="min-w-0">
                        <span className="block font-medium">{fullName(client)}</span>
                        <span className="block text-xs text-in-muted">{coach?.name ?? "Sans coach"}</span>
                      </span>
                    </Link>
                  </td>
                  <td className="px-3 py-3 text-in-muted">{pack ? packLabel(pack.totalSessions) : "Aucun pack"}</td>
                  <td className="px-3 py-3">
                    {progress ? (
                      <span className="flex items-center gap-3">
                        <ProgressBar progress={progress} size="sm" />
                        <span className="w-20 shrink-0 text-xs text-in-muted tabular-nums">
                          <b className="font-semibold text-in-fg">{progress.completed}</b>/{progress.total}
                          <span className="ml-1.5 text-in-faint">({progress.remaining} rest.)</span>
                        </span>
                      </span>
                    ) : (
                      "–"
                    )}
                  </td>
                  <td className="px-3 py-3 text-in-muted tabular-nums">
                    {lastSessionOn ? formatDate(lastSessionOn) : "Aucune"}
                  </td>
                  <td className="px-5 py-3">
                    {client.status === "inactive" ? (
                      <Pill tone="neutral">Inactif</Pill>
                    ) : expired ? (
                      <Pill tone="urgent">Pack expiré</Pill>
                    ) : progress ? (
                      <PackPill level={progress.level} />
                    ) : (
                      <Pill tone="neutral">Sans pack</Pill>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
