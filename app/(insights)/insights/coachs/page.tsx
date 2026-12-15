import type { Metadata } from "next";
import { Suspense } from "react";
import { CoachAccessToggle, NewCoachForm } from "@/components/insights/coaches/CoachForms";
import { Avatar, PageHeader, PageSkeleton, Panel, Pill } from "@/components/insights/ui";
import { requireAdmin } from "@/lib/insights/auth/access";
import { listClientSummaries, listCoaches } from "@/lib/insights/services/queries";

export const metadata: Metadata = { title: "Coachs" };

export default function CoachesPage() {
  return (
    <>
      <PageHeader
        title="Coachs"
        description="Les administrateurs voient tout. Les autres coachs ne voient que leurs clients, sans les consultations ni les notes et retours des clients."
      />
      <Suspense fallback={<PageSkeleton rows={5} />}>
        <Coaches />
      </Suspense>
    </>
  );
}

async function Coaches() {
  await requireAdmin();
  const [coaches, clients] = await Promise.all([listCoaches(), listClientSummaries()]);
  const sorted = [...coaches].sort(
    (a, b) => Number(b.isAdmin) - Number(a.isAdmin) || Number(b.active) - Number(a.active) || a.name.localeCompare(b.name, "fr"),
  );

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_26rem]">
      <Panel title="Équipe">
        <ul className="divide-y divide-in-border">
          {sorted.map((c) => {
            const n = clients.filter((s) => s.client.coachId === c.id && s.client.status === "active").length;
            return (
              <li key={c.id} className="flex items-center gap-3.5 px-5 py-3.5">
                <Avatar name={c.name} src={c.avatar} size={36} />
                <span className="min-w-0 flex-1">
                  <span className={`block truncate text-sm font-medium ${c.active ? "" : "text-in-faint"}`}>{c.name}</span>
                  <span className="block truncate text-xs text-in-muted">
                    {c.email ?? "Sans e-mail"} · {n} client{n > 1 ? "s" : ""} actif{n > 1 ? "s" : ""}
                  </span>
                </span>
                {c.isAdmin ? (
                  <Pill tone="done">Admin</Pill>
                ) : c.active ? (
                  <Pill tone="ok">Actif</Pill>
                ) : (
                  <Pill tone="neutral">Désactivé</Pill>
                )}
                {!c.isAdmin && <CoachAccessToggle coachId={c.id} active={c.active} name={c.name} />}
              </li>
            );
          })}
        </ul>
        <p className="border-t border-in-border px-5 py-2.5 text-[0.7rem] text-in-faint">
          Un coach désactivé ne peut plus se connecter. Pensez à réattribuer ses clients depuis leur fiche.
        </p>
      </Panel>

      <Panel title="Ajouter un coach">
        <NewCoachForm />
      </Panel>
    </div>
  );
}
