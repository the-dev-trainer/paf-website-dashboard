import type { Metadata } from "next";
import { Suspense } from "react";
import { changeCollaboratorPasswordAction, collaboratorSignOut } from "@/app/(insights)/espace-collaborateur/actions";
import { IconLogout } from "@/components/insights/icons";
import { PasswordForm } from "@/components/insights/settings/SettingsForms";
import { ThemePicker } from "@/components/insights/settings/ThemePicker";
import { btn, PageHeader, Panel, Skeleton } from "@/components/insights/ui";
import { requireCollaborator } from "@/lib/collaborators/service";

export const metadata: Metadata = { title: "Paramètres" };

export default function CollaboratorSettingsPage() {
  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader title="Paramètres" description="Apparence et mot de passe." />
      <Panel title="Apparence">
        <div className="p-5">
          <p className="mb-4 text-sm text-in-muted">Le thème est enregistré sur cet appareil.</p>
          <ThemePicker />
        </div>
      </Panel>
      <Suspense fallback={<Skeleton className="h-64 w-full rounded-xl" />}>
        <Account />
      </Suspense>
    </div>
  );
}

async function Account() {
  const me = await requireCollaborator();
  return (
    <Panel title="Compte">
      <div className="space-y-1 border-b border-in-border px-5 py-4 text-sm">
        <p className="text-in-muted">E-mail de connexion</p>
        <p className="font-medium break-words">{me.email}</p>
      </div>
      <div className="border-b border-in-border px-5 py-4">
        <p className="mb-4 text-sm font-medium">Mot de passe</p>
        <PasswordForm change={changeCollaboratorPasswordAction} />
      </div>
      <form action={collaboratorSignOut} className="px-5 py-4">
        <button type="submit" className={btn("secondary")}>
          <IconLogout className="h-4 w-4" />
          Se déconnecter
        </button>
      </form>
    </Panel>
  );
}
