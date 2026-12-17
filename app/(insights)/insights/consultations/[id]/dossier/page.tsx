import { T } from "@/components/insights/i18n";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { DossierForm } from "@/components/insights/dossier/DossierForm";
import { StartDossierButton } from "@/components/insights/dossier/ReportActions";
import { PageHeader, PageSkeleton, Panel } from "@/components/insights/ui";
import { requireAdmin } from "@/lib/insights/auth/access";
import { formatDate } from "@/lib/insights/domain/dates";
import { KIND_LABEL, sectionsFor } from "@/lib/insights/dossier/schema";
import { getDossierView } from "@/lib/insights/services/dossiers";

export const metadata: Metadata = { title: "Dossier de consultation" };

export default function DossierPage({ params }: PageProps<"/insights/consultations/[id]/dossier">) {
  return (
    <Suspense fallback={<PageSkeleton rows={8} />}>
      <Dossier params={params} />
    </Suspense>
  );
}

async function Dossier({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const view = await getDossierView(id);
  if (!view) notFound();
  const base = `/insights/consultations/${id}`;
  // A finalized dossier is read as its compte rendu; "Modifier" reopens it.
  if (view.dossier?.status === "completed") redirect(`${base}/compte-rendu`);

  const { consultation: c, kind } = view;
  const header = (
    <PageHeader
      back={{ href: "/insights/consultations", label: "Consultations" }}
      title={`${KIND_LABEL[kind]} · ${c.clientName}`}
      description={`${c.type} du ${formatDate(c.date)} à ${c.time.slice(0, 5)} · ${view.professionalName}`}
    />
  );

  if (!view.dossier)
    return (
      <>
        {header}
        <Panel bodyClassName="p-6">
          <p className="text-sm font-semibold"><T>Le dossier n’est pas encore commencé.</T></p>
          <p className="mt-1 max-w-xl text-sm text-in-muted">
            <T>{kind === "checking"
              ? "Le checking reprend le dossier médical, le point précédent et les séances des 3 derniers mois pour calculer l’évolution."
              : kind === "suivi"
              ? "Le point du mois reprend les mesures M0 du dossier médical et le point précédent pour calculer l’évolution."
              : "Le dossier suit la fiche PAF : identification, anamnèse, examen, biologie, synthèse et plan d’action."}{" "}
            {sectionsFor(kind).length} sections, enregistrées au fur et à mesure.</T>
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            {c.status === "cancelled" ? (
              <p className="text-sm text-in-urgent"><T>Cette consultation est annulée.</T></p>
            ) : (
              <StartDossierButton consultationId={c.id} href={`${base}/dossier`} label="Commencer le dossier" />
            )}
          </div>
        </Panel>
      </>
    );

  return (
    <>
      {header}
      <DossierForm
        dossierId={view.dossier.id}
        kind={kind}
        initial={view.dossier.answers}
        ctx={view.ctx}
        title={KIND_LABEL[kind]}
        compteRenduHref={`${base}/compte-rendu`}
      />
    </>
  );
}
