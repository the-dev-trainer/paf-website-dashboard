import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { SignFeedback } from "@/components/client-space/SignFeedback";
import { FeedbackDetails, RatingBadge } from "@/components/insights/clients/SessionFeedback";
import { IconCheck } from "@/components/insights/icons";
import { EmptyState, PageHeader, PageSkeleton, Panel, Pill } from "@/components/insights/ui";
import { requireClient } from "@/lib/insights/auth/dal";
import { formatDate } from "@/lib/insights/domain/dates";
import { getClientSpace } from "@/lib/insights/services/queries";

export const metadata: Metadata = { title: "Mes avis" };

export default function FeedbackPage() {
  return (
    <div className="max-w-3xl">
      <PageHeader title="Mes avis" description="Après chaque séance, dites-nous comment elle s’est passée et notez votre coach." />
      <Suspense fallback={<PageSkeleton rows={4} />}>
        <Feedback />
      </Suspense>
    </div>
  );
}

async function Feedback() {
  const me = await requireClient();
  const data = await getClientSpace(me.id);
  if (!data) notFound();
  const { toGive, given } = data;
  return (
    <div className="space-y-6">
      <Panel title="À donner" action={toGive.length > 0 && <Pill tone="warn">{toGive.length} en attente</Pill>}>
        {toGive.length > 0 ? (
          <SignFeedback sessions={toGive} />
        ) : (
          <EmptyState icon={<IconCheck />} title="Vous êtes à jour" text="Votre prochaine séance apparaîtra ici dès que votre coach l’aura enregistrée." />
        )}
      </Panel>
      {given.length > 0 && (
        <Panel title="Déjà donnés">
          <ul className="divide-y divide-in-border">
            {given.map((s) => (
              <li key={s.id} className="px-5 py-3">
                <details>
                  <summary className="flex cursor-pointer items-center justify-between gap-3 text-sm font-medium select-none">
                    Séance du {formatDate(s.performedOn)}
                    <RatingBadge rating={s.rating} withLabel={false} />
                  </summary>
                  <div className="mt-3 rounded-lg bg-in-subtle px-3 py-2.5">
                    <FeedbackDetails experience={s.experience} discomfort={s.discomfort} own />
                  </div>
                </details>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  );
}
