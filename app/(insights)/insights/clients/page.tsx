import { Labelled, T } from "@/components/insights/i18n";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ClientFilters } from "@/components/insights/clients/ClientFilters";
import { IconClients, IconPlus } from "@/components/insights/icons";
import { Avatar, ButtonLink, EmptyState, PackPill, PageHeader, PageSkeleton, Pill, ProgressBar } from "@/components/insights/ui";
import { codeSummaries, type CodeSummary } from "@/lib/finance/service";
import { requireCoach } from "@/lib/insights/auth/dal";
import { formatDate } from "@/lib/insights/domain/dates";
import { fullName, listClientSummaries, matchesFilter, type ClientFilter } from "@/lib/insights/services/queries";
import { boughtSessions } from "@/lib/insights/domain/packs";
import { planLabel } from "@/lib/packs";
import { formatPrice } from "@/lib/site";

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
              <T>Nouveau client</T>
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
  const coach = await requireCoach();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : "";
  const statut = typeof sp.statut === "string" && sp.statut in FILTERS ? sp.statut : "tous";

  // Admins see their own clients by default and can switch to every coach's clients.
  const all = coach.isAdmin && sp.vue === "tous";
  const [matching, codes] = await Promise.all([
    listClientSummaries({ q, viewer: coach, mine: !all }),
    coach.isAdmin ? codeSummaries() : new Map<string, CodeSummary>(),
  ]);
  const rows = matching.filter((s) => matchesFilter(s, FILTERS[statut]));
  const counts = Object.fromEntries(
    Object.entries(FILTERS).map(([k, f]) => [k, matching.filter((s) => matchesFilter(s, f)).length]),
  );

  const scopeHref = (vue: "mes" | "tous") => {
    const next = new URLSearchParams();
    if (q) next.set("q", q);
    if (statut !== "tous") next.set("statut", statut);
    if (vue === "tous") next.set("vue", "tous");
    const str = next.toString();
    return str ? `/insights/clients?${str}` : "/insights/clients";
  };

  return (
    <>
    {coach.isAdmin && (
      <Labelled as="nav" label="Clients affichés" className="mb-4 inline-flex rounded-lg border border-in-border bg-in-surface p-1">
        {([
          ["mes", "Mes clients"],
          ["tous", "Tous les clients"],
        ] as const).map(([vue, label]) => {
          const active = (vue === "tous") === all;
          return (
            <Link
              key={vue}
              href={scopeHref(vue)}
              scroll={false}
              aria-current={active ? "page" : undefined}
              className={`flex h-8 items-center rounded-md px-3 text-[0.8rem] font-medium transition-colors ${
                active ? "bg-in-accent-soft text-in-accent-text" : "text-in-muted hover:bg-in-subtle hover:text-in-fg"
              }`}
            >
              <T>{label}</T>
            </Link>
          );
        })}
      </Labelled>
    )}
    <section className="overflow-hidden rounded-xl border border-in-border bg-in-surface">
      <ClientFilters counts={counts} />

      {rows.length === 0 ? (
        <EmptyState
          icon={<IconClients />}
          title={
            q
              ? `Aucun client ne correspond à « ${q} »`
              : !all && statut === "tous"
                ? "Aucun client ne vous est attribué"
                : "Aucun client dans cette catégorie"
          }
          text={q ? "Vérifiez l’orthographe ou changez de filtre." : undefined}
          action={
            !q && statut === "tous" ? (
              <ButtonLink href="/insights/clients/nouveau"><T>Ajouter un premier client</T></ButtonLink>
            ) : undefined
          }
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[46rem] text-left text-sm">
            <thead>
              <tr className="border-b border-in-border text-xs text-in-muted">
                <th scope="col" className="px-5 py-3 font-medium"><T>Client</T></th>
                <th scope="col" className="px-3 py-3 font-medium"><T>Pack</T></th>
                <th scope="col" className="w-[24%] px-3 py-3 font-medium"><T>Séances</T></th>
                <th scope="col" className="px-3 py-3 font-medium"><T>Dernière séance</T></th>
                <th scope="col" className="px-5 py-3 font-medium"><T>Statut</T></th>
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
                      <Avatar name={fullName(client)} size={34} presenceId={client.id} />
                      <span className="min-w-0">
                        <span className="block font-medium">{fullName(client)}</span>
                        <span className="block text-xs text-in-muted"><T>{coach?.name ?? "Sans coach"}</T></span>
                        {codes.has(client.id) && (
                          <span className="block text-xs text-in-muted">
                            <span className="font-mono text-in-accent-text">{codes.get(client.id)!.code}</span>
                            {codes.get(client.id)!.discount > 0 && <T> · remise {formatPrice(codes.get(client.id)!.discount)}</T>}
                          </span>
                        )}
                      </span>
                    </Link>
                  </td>
                  <td className="px-3 py-3 text-in-muted"><T>{pack ? planLabel(pack.plan ?? null, boughtSessions(pack)) : "Aucun pack"}</T></td>
                  <td className="px-3 py-3">
                    {progress ? (
                      <span className="flex items-center gap-3">
                        <ProgressBar progress={progress} size="sm" />
                        <span className="w-20 shrink-0 text-xs text-in-muted tabular-nums">
                          <b className="font-semibold text-in-fg">{progress.completed}</b>/{progress.total}
                          <span className="ml-1.5 text-in-faint"><T>({progress.remaining} rest.)</T></span>
                        </span>
                      </span>
                    ) : (
                      "–"
                    )}
                  </td>
                  <td className="px-3 py-3 text-in-muted tabular-nums">
                    <T>{lastSessionOn ? formatDate(lastSessionOn) : "Aucune"}</T>
                  </td>
                  <td className="px-5 py-3">
                    {client.status === "inactive" ? (
                      <Pill tone="neutral"><T>Inactif</T></Pill>
                    ) : expired ? (
                      <Pill tone="urgent"><T>Pack expiré</T></Pill>
                    ) : progress ? (
                      <PackPill level={progress.level} />
                    ) : (
                      <Pill tone="neutral"><T>Sans pack</T></Pill>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
    </>
  );
}
