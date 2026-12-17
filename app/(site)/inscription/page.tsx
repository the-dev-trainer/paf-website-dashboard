import type { Metadata } from "next";
import { Suspense } from "react";
import { RegistrationForm } from "@/components/inscription/RegistrationForm";
import { wrap } from "@/components/univers/ui";
import { isPlan } from "@/lib/packs";

export const metadata: Metadata = {
  title: "S’inscrire : packs Standard, Gold et Premium",
  description:
    "Choisissez votre pack d’entraînement à Dakar : 12 séances personnalisées, nutrition et suivi. Inscription en ligne, paiement par Wave ou Orange Money.",
};

export default function RegistrationPage({ searchParams }: PageProps<"/inscription">) {
  return (
    <section className="min-h-svh bg-ink pt-32 pb-20 text-white sm:pt-36">
      <div className={wrap}>
        <p className="label text-purple">Inscription</p>
        <h1 className="font-condensed mt-4 text-5xl leading-[0.98] sm:text-6xl">
          Choisissez votre <span className="text-purple">pack</span>
        </h1>
        <p className="mt-5 mb-10 max-w-2xl text-base leading-relaxed text-fog">
          Chaque pack comprend 12 séances d’entraînement personnel. Inscrivez-vous, payez par Wave ou Orange Money, puis choisissez la date de
          votre consultation.
        </p>
        <Suspense fallback={<div className="h-[50rem] animate-pulse rounded-2xl bg-white/5" />}>
          <Form searchParams={searchParams} />
        </Suspense>
      </div>
    </section>
  );
}

/** The link of a client or a collaborator carries their code: /inscription?code=PAF-XXXXX. */
async function Form({ searchParams }: Pick<PageProps<"/inscription">, "searchParams">) {
  const { code, pack } = await searchParams;
  return (
    <RegistrationForm
      initialPlan={isPlan(pack) ? pack : null}
      initialCode={typeof code === "string" && /^[A-Za-z0-9-]{4,20}$/.test(code) ? code.toUpperCase() : ""}
    />
  );
}
