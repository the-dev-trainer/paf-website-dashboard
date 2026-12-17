import { T } from "@/components/insights/i18n";
import type { Metadata } from "next";
import { Suspense } from "react";
import { signOut } from "@/app/(insights)/connexion/actions";
import { PasswordForm, ProfileForm } from "@/components/insights/settings/SettingsForms";
import { LanguagePicker } from "@/components/insights/settings/LanguagePicker";
import { ThemePicker } from "@/components/insights/settings/ThemePicker";
import { IconLogout } from "@/components/insights/icons";
import { Avatar, btn, PageHeader, Panel, Pill, Skeleton } from "@/components/insights/ui";
import { requireCoach } from "@/lib/insights/auth/dal";

export const metadata: Metadata = { title: "Paramètres" };

export default function SettingsPage() {
  return (
    <div className="max-w-5xl space-y-6">
      <PageHeader title="Paramètres" description="Apparence, langue, profil et compte." />

      <Panel title="Apparence">
        <div className="p-5">
          <p className="mb-4 text-sm text-in-muted"><T>Le thème est enregistré sur cet appareil et appliqué à tout le tableau de bord.</T></p>
          <ThemePicker />
        </div>
      </Panel>

      <Panel title="Langue">
        <div className="p-5">
          <p className="mb-4 text-sm text-in-muted"><T>La langue est enregistrée sur cet appareil. Les dossiers de consultation, les comptes rendus et les e-mails aux clients restent en français.</T></p>
          <LanguagePicker />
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
            <Avatar name={coach.name} src={coach.avatar} size={72} presenceId={coach.id} />
            <p className="text-center text-xs text-in-faint"><T>Photo issue du site Peak Athletic Force</T></p>
          </div>
          <div className="flex-1">
            <ProfileForm name={coach.name} title={coach.title} />
          </div>
        </div>
      </Panel>

      <Panel title="Compte">
        <dl className="divide-y divide-in-border text-sm">
          <div className="flex flex-col gap-1 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <dt className="text-in-muted"><T>Adresse de connexion</T></dt>
            <dd className="font-medium">{coach.email}</dd>
          </div>
          <div className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <dt className="text-in-muted"><T>Authentification</T></dt>
            <dd className="flex items-center gap-2">
              <Pill tone="ok"><T>Supabase</T></Pill>
            </dd>
          </div>
          <div className="px-5 py-4">
            <p className="mb-4 font-medium"><T>Mot de passe</T></p>
            <PasswordForm />
          </div>
          <div className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-medium"><T>Session</T></p>
              <p className="text-in-muted"><T>Vous restez connecté sur cet appareil jusqu’à la déconnexion.</T></p>
            </div>
            <form action={signOut}>
              <button type="submit" className={btn("secondary")}>
                <IconLogout className="h-4 w-4" />
                <T>Se déconnecter</T>
              </button>
            </form>
          </div>
        </dl>
      </Panel>
    </>
  );
}
