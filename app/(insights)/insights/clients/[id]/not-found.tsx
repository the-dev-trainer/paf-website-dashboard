import { ButtonLink } from "@/components/insights/ui";

export default function ClientNotFound() {
  return (
    <div className="mx-auto max-w-md py-20 text-center">
      <p className="text-base font-semibold">Client introuvable</p>
      <p className="mt-2 text-sm text-in-muted">Cette fiche n’existe pas ou a été supprimée.</p>
      <ButtonLink href="/insights/clients" className="mt-6">
        Retour aux clients
      </ButtonLink>
    </div>
  );
}
