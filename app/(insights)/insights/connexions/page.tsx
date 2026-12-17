import { T } from "@/components/insights/i18n";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AutoRefresh, PresenceText } from "@/components/insights/Presence";
import { Avatar, EmptyState, PageHeader, PageSkeleton, Panel } from "@/components/insights/ui";
import { requireAdmin } from "@/lib/insights/auth/access";
import { formatRelative } from "@/lib/insights/domain/dates";
import { listConnections, type Connection } from "@/lib/insights/services/presence";

export const metadata: Metadata = { title: "Connexions" };

export default function ConnectionsPage() {
  return (
    <>
      <PageHeader
        title="Connexions"
        description="Qui est connecté, et ce que chacun a fait récemment. Vert : connecté · jaune : inactif depuis 5 minutes · rouge : déconnecté."
      />
      <Suspense fallback={<PageSkeleton rows={8} />}>
        <Connections />
      </Suspense>
    </>
  );
}

async function Connections() {
  await requireAdmin();
  const { coaches, clients, available } = await listConnections();
  return (
    <>
      <AutoRefresh />
      {!available && (
        <p role="alert" className="mb-6 rounded-xl bg-in-warn-soft p-4 text-sm text-in-warn">
          <T>Le suivi des connexions n’est pas encore actif : exécutez la dernière migration Supabase.</T>
        </p>
      )}
      <div className="grid items-start gap-6 xl:grid-cols-2">
        <People title="Coachs" people={coaches} empty="Aucun coach actif" />
        <People title="Clients" people={clients} empty="Aucun client n’a de compte pour l’instant" />
      </div>
    </>
  );
}

function People({ title, people, empty }: { title: string; people: Connection[]; empty: string }) {
  const online = people.filter((p) => p.state !== "offline").length;
  return (
    <Panel
      title={title}
      action={
        <span className="text-xs text-in-muted tabular-nums">
          <T>{online}/{people.length} en ligne</T>
        </span>
      }
    >
      {people.length === 0 ? (
        <EmptyState title={empty} />
      ) : (
        <ul className="divide-y divide-in-border">
          {people.map((p) => (
            <li key={p.id} className="px-5 py-3.5">
              <div className="flex items-center gap-3.5">
                <Avatar name={p.name} src={p.avatar} size={36} presenceId={p.id} />
                <div className="min-w-0 flex-1">
                  {p.kind === "client" ? (
                    <Link href={`/insights/clients/${p.id}`} className="block truncate text-sm font-medium hover:underline">
                      {p.name}
                    </Link>
                  ) : (
                    <p className="truncate text-sm font-medium">{p.name}</p>
                  )}
                  <p className="truncate text-xs text-in-muted">
                    <PresenceText id={p.id} lastSeen={p.lastSeenAt && formatRelative(p.lastSeenAt)} page={p.page} />
                  </p>
                </div>
              </div>
              {p.recent.length === 0 ? (
                <p className="mt-2 pl-[3.125rem] text-xs text-in-faint"><T>Aucune activité récente.</T></p>
              ) : (
                <details className="mt-2 pl-[3.125rem]">
                  <summary className="cursor-pointer text-xs text-in-muted select-none">
                    <T>{p.recent[0].message}</T> <span className="text-in-faint"><T>({formatRelative(p.recent[0].createdAt)})</T></span>
                  </summary>
                  <ol className="mt-2 space-y-1.5 border-l border-in-border pl-3">
                    {p.recent.slice(1).map((a) => (
                      <li key={a.id} className="text-xs">
                        <T>{a.message}</T> <time dateTime={a.createdAt} className="text-in-faint"><T>({formatRelative(a.createdAt)})</T></time>
                      </li>
                    ))}
                  </ol>
                </details>
              )}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
