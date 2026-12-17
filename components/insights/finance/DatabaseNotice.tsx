import { T } from "@/components/insights/i18n";

/** Shown on the finance pages until the Supabase migration has been run. */
export function DatabaseNotice() {
  return (
    <p role="alert" className="rounded-xl bg-in-warn-soft p-4 text-sm text-in-warn">
      <T>La base de données n’est pas à jour : exécutez la dernière migration Supabase.</T>
    </p>
  );
}
