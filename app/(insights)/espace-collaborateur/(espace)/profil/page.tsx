import type { Metadata } from "next";
import { Suspense } from "react";
import { Avatar, PageHeader, PageSkeleton, Panel, Pill } from "@/components/insights/ui";
import { COLLABORATOR_STATUS } from "@/lib/collaborators/model";
import { requireCollaborator } from "@/lib/collaborators/service";
import { formatDate } from "@/lib/insights/domain/dates";

export const metadata: Metadata = { title: "Mon profil" };

export default function CollaboratorProfilePage() {
  return (
    <div className="max-w-3xl">
      <PageHeader title="Mon profil" />
      <Suspense fallback={<PageSkeleton rows={4} />}>
        <Profile />
      </Suspense>
    </div>
  );
}

async function Profile() {
  const me = await requireCollaborator();
  const name = `${me.firstName} ${me.lastName}`;
  const status = me.status === "pending" ? { ...COLLABORATOR_STATUS.pending, label: "En attente" } : COLLABORATOR_STATUS[me.status];
  return (
    <Panel>
      <div className="flex items-center gap-4 border-b border-in-border p-5 sm:p-6">
        <Avatar name={name} size={64} />
        <div className="min-w-0 space-y-1.5">
          <p className="truncate text-lg font-semibold">{name}</p>
          <Pill tone={status.tone}>{status.label}</Pill>
        </div>
      </div>
      <dl className="divide-y divide-in-border text-sm">
        {[
          ["E-mail de connexion", me.email],
          ["Numéro", me.phone],
          ["Code promo", me.code],
          ["Collaborateur depuis le", formatDate(me.createdAt.slice(0, 10))],
        ].map(([label, value]) => (
          <div key={label} className="flex flex-col gap-1 px-5 py-3.5 sm:flex-row sm:justify-between sm:gap-4 sm:px-6">
            <dt className="text-in-muted">{label}</dt>
            <dd className="font-medium break-words">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="border-t border-in-border px-5 py-4 text-sm text-in-muted sm:px-6">Une information à corriger ? Contactez-nous sur WhatsApp.</p>
    </Panel>
  );
}
