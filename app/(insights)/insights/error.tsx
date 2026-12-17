"use client";

import { T } from "@/components/insights/i18n";
import { btn } from "@/components/insights/ui";

export default function DashboardError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto max-w-md py-20 text-center">
      <p className="text-base font-semibold"><T>Cette page n’a pas pu être chargée.</T></p>
      <p className="mt-2 text-sm text-in-muted">
        <T>Une erreur est survenue lors de la lecture des données. Vos informations n’ont pas été modifiées.</T>
      </p>
      <button type="button" onClick={reset} className={`${btn("primary")} mt-6`}>
        <T>Réessayer</T>
      </button>
    </div>
  );
}
