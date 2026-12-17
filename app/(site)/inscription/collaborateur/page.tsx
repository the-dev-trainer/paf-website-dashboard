import type { Metadata } from "next";
import { CollaboratorForm } from "@/components/collaborators/CollaboratorForm";
import { wrap } from "@/components/univers/ui";
import { COMMISSION, MONTHLY_MAX, PROMO_DISCOUNT } from "@/lib/collaborators/model";
import { formatPrice } from "@/lib/site";

export const metadata: Metadata = {
  title: "Devenir collaborateur",
  description: "Recevez un code promo Peak Athletic Force, partagez-le et gagnez une commission pour chaque nouveau client inscrit sur le site.",
};

const STEPS = [
  ["Vous recevez votre code", "Remplissez le formulaire : votre code promo est créé tout de suite. Il devient actif quand notre équipe a validé votre demande."],
  ["Vous le partagez", `La personne s’inscrit à un pack sur notre site avec votre code. Elle paie ${formatPrice(PROMO_DISCOUNT)} de moins sur son premier paiement.`],
  ["Vous gagnez votre commission", `${formatPrice(COMMISSION)} par nouveau client, dès que notre équipe a vérifié son paiement.`],
] as const;

const RULES = [
  `Vos commissions sont limitées à ${formatPrice(MONTHLY_MAX)} par mois, soit ${MONTHLY_MAX / COMMISSION} clients. Le compteur repart à zéro chaque mois.`,
  "Seules les inscriptions faites sur le site avec votre code comptent.",
  "Le code est réservé aux nouveaux clients. Vous ne pouvez pas l’utiliser pour vous-même.",
  "Si un paiement est annulé, la commission l’est aussi.",
];

export default function CollaboratorSignUpPage() {
  return (
    <section className="min-h-svh bg-ink pt-32 pb-20 text-white sm:pt-36">
      <div className={wrap}>
        <p className="label text-purple">Collaborateur</p>
        <h1 className="font-condensed mt-4 text-5xl leading-[0.98] sm:text-6xl">
          Faites connaître PAF, <span className="text-purple">gagnez {formatPrice(COMMISSION)}</span> par client
        </h1>
        <div className="mt-12 grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:items-start">
          <div>
            <h2 className="text-xl font-bold tracking-tight">Comment ça marche</h2>
            <ol className="mt-6 space-y-6">
              {STEPS.map(([title, text], i) => (
                <li key={title} className="flex gap-4">
                  <span className="font-condensed w-7 shrink-0 text-3xl leading-none text-purple tabular-nums">{i + 1}</span>
                  <div>
                    <h3 className="font-semibold">{title}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-fog">{text}</p>
                  </div>
                </li>
              ))}
            </ol>
            <h2 className="mt-10 text-xl font-bold tracking-tight">Les conditions</h2>
            <ul className="mt-4 list-disc space-y-2.5 pl-5 text-sm leading-relaxed text-fog marker:text-purple">
              {RULES.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          </div>
          <CollaboratorForm />
        </div>
      </div>
    </section>
  );
}
