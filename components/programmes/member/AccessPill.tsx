import { Pill } from "@/components/insights/ui";
import type { AccessState } from "@/lib/programmes/model";

/** Where the member stands, in one word. */
export function AccessPill({ access }: { access: AccessState }) {
  if (access.pending) return <Pill tone="warn">Paiement en vérification</Pill>;
  if (access.active) return <Pill tone="ok">Accès actif</Pill>;
  if (access.completed) return <Pill tone="done">Programme terminé</Pill>;
  if (access.unlockedMonths) return <Pill tone="urgent">Accès expiré</Pill>;
  return <Pill tone="neutral">En attente de paiement</Pill>;
}
