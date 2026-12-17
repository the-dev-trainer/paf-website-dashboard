import { T } from "@/components/insights/i18n";
import { ButtonLink } from "@/components/insights/ui";

export default function ClientNotFound() {
  return (
    <div className="mx-auto max-w-md py-20 text-center">
      <p className="text-base font-semibold"><T>Client introuvable</T></p>
      <p className="mt-2 text-sm text-in-muted"><T>Cette fiche n’existe pas ou a été supprimée.</T></p>
      <ButtonLink href="/insights/clients" className="mt-6">
        <T>Retour aux clients</T>
      </ButtonLink>
    </div>
  );
}
