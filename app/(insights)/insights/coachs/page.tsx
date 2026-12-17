import { T } from "@/components/insights/i18n";
import type { Metadata } from "next";
import { Suspense } from "react";
import { CoachAccessToggle, NewCoachForm } from "@/components/insights/coaches/CoachForms";
import { RatingBadge } from "@/components/insights/clients/SessionFeedback";
import { Avatar, PageHeader, PageSkeleton, Panel, Pill } from "@/components/insights/ui";
import { requireAdmin } from "@/lib/insights/auth/access";
import { formatDate } from "@/lib/insights/domain/dates";
import { SCORE_EVERY } from "@/lib/insights/domain/feedback";
import { listClientSummaries, listCoaches, listCoachScores } from "@/lib/insights/services/queries";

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
  const [coaches, clients, scores] = await Promise.all([listCoaches(), listClientSummaries(), listCoachScores()]);
  const sorted = [...coaches].sort(
    (a, b) => Number(b.isAdmin) - Number(a.isAdmin) || Number(b.active) - Number(a.active) || a.name.localeCompare(b.name, "fr"),
  );

  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_26rem]">
      <div className="min-w-0 space-y-6">
        <Panel title="Équipe">
          <ul className="divide-y divide-in-border">
            {sorted.map((c) => {
              const n = clients.filter((s) => s.client.coachId === c.id && s.client.status === "active").length;
              return (
                <li key={c.id} className="flex items-center gap-3.5 px-5 py-3.5">
                  <Avatar name={c.name} src={c.avatar} size={36} presenceId={c.id} />
                  <span className="min-w-0 flex-1">
                    <span className={`block truncate text-sm font-medium ${c.active ? "" : "text-in-faint"}`}>{c.name}</span>
                    <span className="block truncate text-xs text-in-muted">
                      <T>{c.email ?? "Sans e-mail"} · {n} client{n > 1 ? "s" : ""} actif{n > 1 ? "s" : ""}</T>
                    </span>
                  </span>
                  {c.isAdmin ? (
                    <Pill tone="done"><T>Admin</T></Pill>
                  ) : c.active ? (
                    <Pill tone="ok"><T>Actif</T></Pill>
                  ) : (
                    <Pill tone="neutral"><T>Désactivé</T></Pill>
                  )}
                  {!c.isAdmin && <CoachAccessToggle coachId={c.id} active={c.active} name={c.name} />}
                </li>
              );
            })}
          </ul>
          <p className="border-t border-in-border px-5 py-2.5 text-[0.7rem] text-in-faint">
            <T>Un coach désactivé ne peut plus se connecter. Pensez à réattribuer ses clients depuis leur fiche.</T>
          </p>
        </Panel>

        <section id="scores" className="scroll-mt-24">
          <Panel title="Scores des coachs">
            <ul className="divide-y divide-in-border">
              {scores.map(({ coach: c, scores: all, towardsNext }) => (
                <li key={c.id} className="px-5 py-4">
                  <div className="flex items-center gap-3.5">
                    <Avatar name={c.name} src={c.avatar} size={36} presenceId={c.id} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{c.name}</p>
                      <p className="text-xs text-in-muted">
                        <T>{all.length ? "Prochain score" : "Premier score"} : {towardsNext}/{SCORE_EVERY} avis signés</T>
                      </p>
                    </div>
                    {all[0] && <RatingBadge rating={all[0].average} />}
                  </div>
                  <div aria-hidden="true" className="mt-3 h-1.5 overflow-hidden rounded-full bg-in-subtle">
                    <div className="h-full rounded-full bg-in-accent" style={{ width: `${(towardsNext / SCORE_EVERY) * 100}%` }} />
                  </div>
                  {all.length > 0 && (
                    <ol className="mt-3 space-y-1.5">
                      {all.map((s) => (
                        <li key={s.number} className="flex items-center justify-between gap-3 text-xs text-in-muted">
                          <span>
                            <T>Score n° {s.number} · avis {(s.number - 1) * SCORE_EVERY + 1} à {s.number * SCORE_EVERY}, le {formatDate(s.reachedAt)}</T>
                          </span>
                          <RatingBadge rating={s.average} withLabel={false} />
                        </li>
                      ))}
                    </ol>
                  )}
                </li>
              ))}
            </ul>
            <p className="border-t border-in-border px-5 py-2.5 text-[0.7rem] text-in-faint">
              <T>Un nouveau score sort tous les {SCORE_EVERY} avis signés par les clients : c’est la moyenne de ces {SCORE_EVERY} notes.</T>
            </p>
          </Panel>
        </section>
      </div>

      <Panel title="Ajouter un coach">
        <NewCoachForm />
      </Panel>
    </div>
  );
}
