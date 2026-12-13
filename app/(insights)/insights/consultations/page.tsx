import type { Metadata } from "next";
import { Suspense } from "react";
import { ConsultationsBoard } from "@/components/insights/consultations/ConsultationsBoard";
import { PageHeader, PageSkeleton } from "@/components/insights/ui";
import { requireCoach } from "@/lib/insights/auth/dal";
import { formatDayMonth, formatWeekday, todayISO } from "@/lib/insights/domain/dates";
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
  await requireCoach();
  const [consultations, coaches, clients] = await Promise.all([
    listConsultations(),
    listCoaches(),
    listClientSummaries({ filter: "all" }),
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
        paymentStatus: c.paymentStatus ?? "none",
        paymentMethod: c.paymentMethod ?? null,
        paymentReference: c.paymentReference ?? null,
      }))}
    />
  );
}
