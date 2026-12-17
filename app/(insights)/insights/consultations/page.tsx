import type { Metadata } from "next";
import { Suspense } from "react";
import { ConsultationsBoard } from "@/components/insights/consultations/ConsultationsBoard";
import { PageHeader, PageSkeleton } from "@/components/insights/ui";
import { requireAdmin } from "@/lib/insights/auth/access";
import { formatDayMonth, formatWeekday, todayISO } from "@/lib/insights/domain/dates";
import { consultationPrice } from "@/lib/payment";
import { dossierSummaries } from "@/lib/insights/services/dossiers";
import { CONSULTATION_TYPES } from "@/lib/insights/services/validation";
import { fullName, listClientSummaries, listCoaches, listConsultations } from "@/lib/insights/services/queries";

export const metadata: Metadata = { title: "Consultations" };

export default function ConsultationsPage() {
  return (
    <>
      <PageHeader title="Consultations" description="Consultations générales, nutritionnelles et bilans de suivi." />
      <Suspense fallback={<PageSkeleton rows={6} />}>
        <Board />
      </Suspense>
    </>
  );
}

async function Board() {
  // Consultations are for admins only.
  await requireAdmin();
  const [consultations, coaches, clients, dossiers] = await Promise.all([
    listConsultations(),
    listCoaches(),
    listClientSummaries({ filter: "all" }),
    dossierSummaries(),
  ]);
  return (
    <ConsultationsBoard
      today={todayISO()}
      types={CONSULTATION_TYPES}
      professionals={coaches.map((c) => ({ id: c.id, name: c.name }))}
      clients={clients.map(({ client }) => ({ id: client.id, name: fullName(client) }))}
      rows={consultations.map((c) => ({
        id: c.id,
        clientId: c.clientId,
        clientName: c.clientName,
        type: c.type,
        date: c.date,
        time: c.time,
        dateLabel: formatDayMonth(c.date),
        weekday: formatWeekday(c.date),
        professionalId: c.professionalId,
        professionalName: c.professional?.name ?? "Non assigné",
        status: c.status,
        notes: c.notes,
        toApprove: c.approval === "pending" && c.status === "scheduled",
        paymentStatus: c.paymentStatus ?? "none",
        paymentMethod: c.paymentMethod ?? null,
        paymentReference: c.paymentReference ?? null,
        paymentAmountReceived: c.paymentAmountReceived ?? null,
        price: consultationPrice(c.type),
        dossier: dossiers.has(c.id) ? { status: dossiers.get(c.id)!.status, sentAt: dossiers.get(c.id)!.sentAt } : null,
      }))}
    />
  );
}
