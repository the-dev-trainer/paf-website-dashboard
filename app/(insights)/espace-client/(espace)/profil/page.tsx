import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PresenceText } from "@/components/insights/Presence";
import { Avatar, ButtonLink, PageHeader, PageSkeleton, Panel } from "@/components/insights/ui";
import { requireClient } from "@/lib/insights/auth/dal";
import { formatDate } from "@/lib/insights/domain/dates";
import { boughtSessions } from "@/lib/insights/domain/packs";
import { getClientSpace } from "@/lib/insights/services/queries";
import { planLabel } from "@/lib/packs";

export const metadata: Metadata = { title: "Mon profil" };

export default function ProfilePage() {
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
  const me = await requireClient();
  const data = await getClientSpace(me.id);
  if (!data) notFound();
  const { client, coach, pack, memberSince } = data;
  const name = `${client.firstName} ${client.lastName}`;
  const rows = [
    ["E-mail de connexion", client.email],
    ["Téléphone", client.phone || "Non renseigné"],
    ["Date de naissance", client.birthDate ? formatDate(client.birthDate) : "Non renseignée"],
    ["Client depuis le", formatDate(memberSince)],
    ["Coach", coach?.name ?? "Non assigné"],
    ["Pack en cours", pack ? planLabel(pack.plan ?? null, boughtSessions(pack)) : "Aucun"],
  ];
  return (
    <Panel>
      <div className="flex items-center gap-4 border-b border-in-border p-5 sm:p-6">
        <Avatar name={name} size={64} presenceId={client.id} />
        <div className="min-w-0">
          <p className="truncate text-lg font-semibold">{name}</p>
          <p className="text-sm text-in-muted"><PresenceText id={client.id} lastSeen={null} page={null} short /></p>
        </div>
      </div>
      <dl className="divide-y divide-in-border text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="flex flex-col gap-1 px-5 py-3.5 sm:flex-row sm:justify-between sm:gap-4 sm:px-6">
            <dt className="text-in-muted">{label}</dt>
            <dd className="font-medium break-words">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-in-border px-5 py-4 sm:px-6">
        <p className="text-sm text-in-muted">Une information à corriger ?</p>
        <ButtonLink href="/espace-client/messages" variant="secondary" size="sm">Écrire aux administrateurs</ButtonLink>
      </div>
    </Panel>
  );
}
