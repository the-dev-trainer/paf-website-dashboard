import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { JoinButton, SignUpForm } from "@/components/programmes/SignUpForm";
import { wrap } from "@/components/univers/ui";
import { ACCESS_DAYS, PROGRAMME_MONTHS } from "@/lib/programmes/model";
import { currentMember, listMemberProgrammes } from "@/lib/programmes/service";
import { PROGRAMME_PRICE, formatPrice, programmes, routes } from "@/lib/site";

export function generateStaticParams() {
  return programmes.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: PageProps<"/cours-en-ligne/[slug]/inscription">): Promise<Metadata> {
  const { slug } = await params;
  const item = programmes.find((p) => p.slug === slug);
  return item ? { title: `Inscription : ${item.title}`, robots: { index: false, follow: true } } : {};
}

export default function SignUpPage({ params }: PageProps<"/cours-en-ligne/[slug]/inscription">) {
  return (
    <section className="min-h-svh bg-paper pt-28 pb-20 sm:pt-32">
      <div className={wrap}>
        <Suspense fallback={<div className="h-[40rem] animate-pulse rounded-2xl bg-white" />}>
          <SignUp params={params} />
        </Suspense>
      </div>
    </section>
  );
}

async function SignUp({ params }: Pick<PageProps<"/cours-en-ligne/[slug]/inscription">, "params">) {
  const { slug } = await params;
  const item = programmes.find((p) => p.slug === slug);
  if (!item) notFound();
  const price = formatPrice(PROGRAMME_PRICE);

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:items-start">
      <aside className="rounded-2xl bg-ink p-6 text-white sm:p-8">
        <Link href={routes.programme(slug)} className="label inline-flex items-center gap-2 text-purple hover:text-white">
          <span aria-hidden="true">←</span> Le programme
        </Link>
        <h1 className="font-condensed mt-4 text-[2.4rem] leading-[0.98] sm:text-5xl">
          Programme en ligne <span className="text-purple">{item.title}</span>
        </h1>
        <dl className="mt-8 space-y-4 text-sm">
          {[
            ["Tarif", `${price} par mois`],
            ["Durée", `${PROGRAMME_MONTHS} mois`],
            ["Accès", `${ACCESS_DAYS} jours par paiement`],
            ["Paiement", "Wave ou Orange Money"],
          ].map(([label, value]) => (
            <div key={label} className="flex gap-4 border-b border-white/10 pb-4">
              <dt className="w-20 shrink-0 text-fog">{label}</dt>
              <dd className="font-medium">{value}</dd>
            </div>
          ))}
        </dl>
        <h2 className="mt-10 text-[0.66rem] font-semibold tracking-[0.24em] text-purple uppercase">Comment ça marche</h2>
        <ol className="mt-4 space-y-3 text-sm text-fog">
          {[
            "Créez votre compte en une minute.",
            `Payez le premier mois (${price}) par Wave ou Orange Money et saisissez la référence de la transaction.`,
            `Dès que nous avons vérifié le paiement, les vidéos du mois 1 s’ouvrent pour ${ACCESS_DAYS} jours.`,
            `Chaque mois, renouvelez pour débloquer le mois suivant, jusqu’au mois ${PROGRAMME_MONTHS}.`,
          ].map((step, i) => (
            <li key={step} className="flex gap-3">
              <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-white/10 text-[0.7rem] font-bold text-white">
                {i + 1}
              </span>
              {step}
            </li>
          ))}
        </ol>
      </aside>

      <div className="rounded-2xl border border-line bg-white p-6 sm:p-8">
        <Account slug={slug} />
      </div>
    </div>
  );
}

async function Account({ slug }: { slug: string }) {
  const member = await currentMember();
  if (member) {
    const enrolled = (await listMemberProgrammes(member)).some((p) => p.enrollment.programmeSlug === slug);
    return (
      <>
        <p className="label text-purple-deep">Vous êtes connecté</p>
        <h2 className="mt-3 text-2xl font-bold tracking-tight text-ink sm:text-3xl">Bonjour {member.firstName}</h2>
        <p className="mt-3 mb-8 text-base leading-relaxed text-steel">
          {enrolled
            ? "Vous suivez déjà ce programme. Retrouvez vos vidéos et vos paiements dans votre espace."
            : "Ajoutez ce programme à votre compte, puis payez le premier mois."}
        </p>
        {enrolled ? (
          <Link
            href={`/mon-programme/${slug}`}
            className="inline-flex min-h-12 w-full items-center justify-center rounded-full bg-purple px-6 text-[0.95rem] font-semibold text-ink transition-colors hover:bg-ink hover:text-white"
          >
            Aller à mon programme
          </Link>
        ) : (
          <JoinButton slug={slug} />
        )}
      </>
    );
  }

  return (
    <>
      <p className="label text-purple-deep">Étape 1 sur 2</p>
      <h2 className="mt-3 text-2xl font-bold tracking-tight text-ink sm:text-3xl">Créez votre compte</h2>
      <p className="mt-3 mb-8 text-base leading-relaxed text-steel">
        Vous vous connecterez avec cet e-mail et ce mot de passe pour regarder vos vidéos.{" "}
        <Link href={`/mon-programme/connexion?programme=${slug}`} className="font-semibold text-purple-deep underline-offset-4 hover:underline">
          Déjà un compte ? Connectez-vous
        </Link>
      </p>
      <SignUpForm slug={slug} />
    </>
  );
}
