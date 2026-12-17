import type { Metadata } from "next";
import { Suspense } from "react";
import { createClientAction } from "@/app/(insights)/insights/actions";
import { ClientForm } from "@/components/insights/clients/ClientForm";
import { PageHeader, PageSkeleton } from "@/components/insights/ui";
import { requireCoach } from "@/lib/insights/auth/dal";
import { todayISO } from "@/lib/insights/domain/dates";
import { MAX_PACK_SESSIONS } from "@/lib/insights/domain/packs";
import { listCoaches } from "@/lib/insights/services/queries";

export const metadata: Metadata = { title: "Nouveau client" };

export default function NewClientPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        back={{ href: "/insights/clients", label: "Clients" }}
        title="Nouveau client"
        description="Créez la fiche et le premier pack de séances."
      />
      <Suspense fallback={<PageSkeleton />}>
        <NewClientForm />
      </Suspense>
    </div>
  );
}

async function NewClientForm() {
  const coach = await requireCoach();
  // Other coaches only create clients for themselves.
  const coaches = coach.isAdmin ? (await listCoaches()).filter((c) => c.active) : [coach];
  return (
    <ClientForm
      action={createClientAction}
      coaches={coaches.map((c) => ({ id: c.id, name: c.name }))}
      sale={{ isAdmin: coach.isAdmin, today: todayISO() }}
      cancelHref="/insights/clients"
      submitLabel="Créer le client"
      defaults={{
        firstName: "",
        lastName: "",
        phone: "",
        email: "",
        coachId: coach.id,
        status: "active",
        notes: "",
        totalSessions: MAX_PACK_SESSIONS,
        startDate: todayISO(),
        expiresAt: "",
        birthDate: "",
      }}
    />
  );
}
