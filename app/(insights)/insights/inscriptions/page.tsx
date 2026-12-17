import type { Metadata } from "next";
import { Suspense } from "react";
import { AutoRefresh } from "@/components/consultations/PaymentClient";
import { DatabaseNotice } from "@/components/insights/finance/DatabaseNotice";
import { RegistrationsBoard } from "@/components/insights/finance/RegistrationsBoard";
import { PageHeader, PageSkeleton } from "@/components/insights/ui";
import { ifReady, listRegistrations } from "@/lib/finance/service";
import { requireAdmin } from "@/lib/insights/auth/access";
import { formatDate, formatRelative, todayISO } from "@/lib/insights/domain/dates";
import { listCoaches, listConsultations } from "@/lib/insights/services/queries";

export const metadata: Metadata = { title: "Inscriptions" };

export default function RegistrationsPage() {
  return (
    <>
      <PageHeader title="Inscriptions" description="Packs choisis sur le site : tarifs, paiements à vérifier et rendez-vous à confirmer." />
      <Suspense fallback={<PageSkeleton rows={6} />}>
        <Content />
      </Suspense>
    </>
  );
}

async function Content() {
  const admin = await requireAdmin();
  const [rows, coaches, consultations] = await Promise.all([ifReady(listRegistrations(admin)), listCoaches(), listConsultations()]);
  if (!rows) return <DatabaseNotice />;
  return (
    <>
      <AutoRefresh seconds={60} />
      <RegistrationsBoard
        today={todayISO()}
        coaches={coaches.filter((c) => c.active).map((c) => ({ id: c.id, name: c.name }))}
        rows={rows.map((r) => ({ ...r, when: formatRelative(r.createdAt) }))}
        appointments={consultations
          .filter((c) => c.approval === "pending" && c.status === "scheduled")
          .map((c) => ({ id: c.id, clientId: c.clientId, clientName: c.clientName, when: `${formatDate(c.date)} à ${c.time}` }))}
      />
    </>
  );
}
