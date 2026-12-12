import type { Metadata } from "next";
import { Suspense } from "react";
import { signOut } from "@/app/(insights)/connexion/actions";
import { ProfileForm, ResetDemo } from "@/components/insights/settings/SettingsForms";
import { ThemePicker } from "@/components/insights/settings/ThemePicker";
import { IconLogout } from "@/components/insights/icons";
import { Avatar, btn, PageHeader, Panel, Pill, Skeleton } from "@/components/insights/ui";
import { requireCoach } from "@/lib/insights/auth/dal";

export const metadata: Metadata = { title: "Paramètres" };

export default function SettingsPage() {
  return (
    <div className="max-w-5xl space-y-6">
      <PageHeader title="Paramètres" description="Apparence, profil et compte." />

      <Panel title="Apparence">
        <div className="p-5">
          <p className="mb-4 text-sm text-in-muted">Le thème est enregistré sur cet appareil et appliqué à tout le tableau de bord.</p>
          <ThemePicker />
        </div>
      </Panel>

      <Suspense fallback={<Skeleton className="h-64 w-full rounded-xl" />}>
        <AccountSettings />
      </Suspense>
    </div>
  );
}

async function AccountSettings() {
  const coach = await requireCoach();
  return (
    <>
      <Panel title="Profil">
        <div className="flex flex-col gap-6 p-5 sm:flex-row">
          <div className="flex shrink-0 flex-col items-center gap-2 sm:w-36">
            <Avatar name={coach.name} src={coach.avatar} size={72} />
            <p className="text-center text-xs text-in-faint">Photo issue du site Peak Athletic Force</p>
          </div>
          <div className="flex-1">
            <ProfileForm name={coach.name} title={coach.title} />
          </div>
        </div>
      </Panel>

      <Panel title="Compte">
        <dl className="divide-y divide-in-border text-sm">
          <div className="flex flex-col gap-1 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <dt className="text-in-muted">Adresse de connexion</dt>
            <dd className="font-medium">{coach.email}</dd>
          </div>
          <div className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <dt className="text-in-muted">Authentification</dt>
            <dd className="flex items-center gap-2">
              <Pill tone="warn">Mode développement local</Pill>
            </dd>
          </div>
          <div className="px-5 py-4">
            <p className="text-sm text-in-muted">
              Le mot de passe est défini dans le fichier <code className="rounded bg-in-subtle px-1.5 py-0.5 text-xs">.env.local</code> du
              serveur. La gestion du compte (changement de mot de passe, réinitialisation par e-mail, ajout de coachs) arrivera avec
              Supabase Auth.
            </p>
          </div>
          <div className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-medium">Données de démonstration</p>
              <p className="text-in-muted">Remet les clients et l’historique à leur état initial.</p>
            </div>
            <ResetDemo />
          </div>
          <div className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-medium">Session</p>
              <p className="text-in-muted">La session expire automatiquement après 8 heures.</p>
            </div>
            <form action={signOut}>
              <button type="submit" className={btn("secondary")}>
                <IconLogout className="h-4 w-4" />
                Se déconnecter
              </button>
            </form>
          </div>
        </dl>
      </Panel>
    </>
  );
}
