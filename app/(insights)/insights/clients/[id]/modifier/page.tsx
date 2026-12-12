import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { updateClientAction } from "@/app/(insights)/insights/actions";
import { ClientForm } from "@/components/insights/clients/ClientForm";
import { PageHeader, PageSkeleton } from "@/components/insights/ui";
import { requireCoach } from "@/lib/insights/auth/dal";
import { todayISO } from "@/lib/insights/domain/dates";
import { MAX_PACK_SESSIONS } from "@/lib/insights/domain/packs";
import { fullName, getClientDetail } from "@/lib/insights/services/queries";

export const metadata: Metadata = { title: "Modifier le client" };

export default function EditClientPage({ params }: PageProps<"/insights/clients/[id]/modifier">) {
  return (
    <div className="mx-auto max-w-3xl">
      <Suspense fallback={<PageSkeleton />}>
        <EditClient params={params} />
      </Suspense>
    </div>
  );
}

async function EditClient({ params }: { params: Promise<{ id: string }> }) {
  await requireCoach();
  const { id } = await params;
  const detail = await getClientDetail(id);
  if (!detail) notFound();
  const { client, pack, progress, coaches } = detail;

  return (
    <>
      <PageHeader
        back={{ href: `/insights/clients/${id}`, label: fullName(client) }}
        title="Modifier le client"
        description="Les séances déjà effectuées ne sont pas modifiées ici : utilisez l’historique de la fiche pour corriger une séance."
      />
      <ClientForm
        action={updateClientAction.bind(null, id)}
        coaches={coaches.map((c) => ({ id: c.id, name: c.name }))}
        completed={progress?.completed ?? 0}
        cancelHref={`/insights/clients/${id}`}
        submitLabel="Enregistrer les modifications"
        defaults={{
          firstName: client.firstName,
          lastName: client.lastName,
          phone: client.phone,
          email: client.email,
          coachId: client.coachId,
          status: client.status,
          notes: client.notes,
          totalSessions: pack?.totalSessions ?? MAX_PACK_SESSIONS,
          startDate: pack?.startDate ?? todayISO(),
          expiresAt: pack?.expiresAt ?? "",
        }}
      />
    </>
  );
}
