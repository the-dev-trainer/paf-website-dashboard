import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { ReportActions } from "@/components/insights/dossier/ReportActions";
import { ReportView } from "@/components/insights/dossier/ReportView";
import { PageHeader, PageSkeleton } from "@/components/insights/ui";
import { requireAdmin } from "@/lib/insights/auth/access";
import { repo } from "@/lib/insights/data";
import { formatDate } from "@/lib/insights/domain/dates";
import { defaultRecipient, getDossierView, reportFor } from "@/lib/insights/services/dossiers";

export const metadata: Metadata = { title: "Compte rendu de consultation" };

export default function CompteRenduPage({ params }: PageProps<"/insights/consultations/[id]/compte-rendu">) {
  return (
    <Suspense fallback={<PageSkeleton rows={10} />}>
      <CompteRendu params={params} />
    </Suspense>
  );
}

async function CompteRendu({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const view = await getDossierView(id);
  if (!view) notFound();
  const base = `/insights/consultations/${id}`;
  // Not finalized yet: back to the form.
  if (view.dossier?.status !== "completed") redirect(`${base}/dossier`);

  const d = view.dossier;
  const [report, sender] = await Promise.all([reportFor(view), d.sentBy ? repo.coaches.get(d.sentBy) : null]);
  const c = view.consultation;

  return (
    <>
      <PageHeader
        back={{ href: "/insights/consultations", label: "Consultations" }}
        title={`Compte rendu · ${c.clientName}`}
        description={`${c.type} du ${formatDate(c.date)} · finalisé par ${report.author}`}
      />
      <ReportActions
        consultationId={c.id}
        dossierId={d.id}
        pdfHref={`${base}/compte-rendu/pdf`}
        dossierHref={`${base}/dossier`}
        recipient={defaultRecipient(view)}
        sent={d.sentAt && d.sentTo ? { at: d.sentAt, to: d.sentTo, by: sender?.name ?? "PAF" } : null}
      />
      <div className="mx-auto max-w-3xl">
        <ReportView report={report} />
      </div>
    </>
  );
}
